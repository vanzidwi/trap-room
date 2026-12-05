import { Room, Client, ServerError } from "colyseus";
import {
  ClientMessages,
  GAME_CONSTANTS,
  JoinOptions,
  SelectLoadoutPayload,
  ServerMessages,
  ToggleReadyPayload,
  UpdateWheelPayload
} from "@trap-room/shared";
import { PlayerState, TrapRoomState } from "../schema/TrapRoomState";

function generateRoomCode(length: number): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let result = "";
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export class TrapRoom extends Room<TrapRoomState> {
  maxClients = GAME_CONSTANTS.MAX_PLAYERS;
  private lastMessageTime = new Map<string, number>();

  onCreate(_options: Partial<JoinOptions>): void {
    const state = new TrapRoomState();
    state.roomCode = generateRoomCode(GAME_CONSTANTS.ROOM_CODE_LENGTH);
    this.setState(state);

    this.setMetadata({ roomCode: state.roomCode });
    this.setPatchRate(GAME_CONSTANTS.SERVER_PATCH_RATE);

    this.registerMessageHandlers();

    this.setSimulationInterval((deltaTimeMs) => {
      this.updateSimulation(deltaTimeMs / 1000);
    }, 1000 / GAME_CONSTANTS.SERVER_TICK_RATE);

    console.log(`[TrapRoom] Created room ${this.roomId} with code ${state.roomCode}`);
  }

  onAuth(_client: Client, options: JoinOptions): boolean {
    if (!options || !options.name || typeof options.name !== "string") {
      throw new ServerError(400, "Nama pemain wajib diisi.");
    }

    const cleanName = options.name.trim();
    if (cleanName.length < 2 || cleanName.length > 16) {
      throw new ServerError(400, "Nama pemain harus 2 - 16 karakter.");
    }

    if (options.role !== "STREAMER" && options.role !== "VIEWER") {
      throw new ServerError(400, "Role tidak valid.");
    }

    if (this.state.gamePhase !== "LOBBY") {
      throw new ServerError(403, "Pertandingan sudah dimulai.");
    }

    let streamerCount = 0;
    let viewerCount = 0;
    this.state.players.forEach((p) => {
      if (p.role === "STREAMER") streamerCount++;
      if (p.role === "VIEWER") viewerCount++;
    });

    if (options.role === "STREAMER" && streamerCount >= GAME_CONSTANTS.MAX_STREAMERS) {
      throw new ServerError(403, "Slot Streamer di room ini sudah terisi.");
    }

    if (options.role === "VIEWER" && viewerCount >= GAME_CONSTANTS.MAX_VIEWERS) {
      throw new ServerError(403, "Slot Viewer (maksimal 5) sudah penuh.");
    }

    return true;
  }

  onJoin(client: Client, options: JoinOptions): void {
    const player = new PlayerState();
    player.sessionId = client.sessionId;
    player.name = options.name.trim().slice(0, 16);
    player.role = options.role;
    player.isReady = options.role === "STREAMER";
    player.connected = true;

    this.state.players.set(client.sessionId, player);

    if (options.role === "STREAMER") {
      this.state.hostId = client.sessionId;
    }

    console.log(
      `[TrapRoom:${this.state.roomCode}] ${player.name} (${player.role}) joined. Total: ${this.state.players.size}/6`
    );
  }

  async onLeave(client: Client, consented: boolean): Promise<void> {
    const player = this.state.players.get(client.sessionId);
    if (!player) return;

    player.connected = false;
    console.log(`[TrapRoom:${this.state.roomCode}] ${player.name} disconnected (consented=${consented})`);

    try {
      if (consented) {
        throw new Error("Consented leave");
      }
      await this.allowReconnection(client, GAME_CONSTANTS.RECONNECT_TIMEOUT_SEC);
      player.connected = true;
      console.log(`[TrapRoom:${this.state.roomCode}] ${player.name} reconnected!`);
    } catch {
      this.state.players.delete(client.sessionId);
      this.lastMessageTime.delete(client.sessionId);

      if (client.sessionId === this.state.hostId) {
        console.log(`[TrapRoom:${this.state.roomCode}] Host left permanently. Closing room.`);
        this.disconnect();
      }
    }
  }

  private isRateLimited(sessionId: string, minIntervalMs = 80): boolean {
    const now = Date.now();
    const last = this.lastMessageTime.get(sessionId) ?? 0;
    if (now - last < minIntervalMs) {
      return true;
    }
    this.lastMessageTime.set(sessionId, now);
    return false;
  }

  private sendError(client: Client, code: string, message: string): void {
    client.send(ServerMessages.ERROR_MSG, { code, message });
  }

  private registerMessageHandlers(): void {
    this.onMessage(ClientMessages.SELECT_LOADOUT, (client, payload: SelectLoadoutPayload) => {
      if (this.isRateLimited(client.sessionId)) return;
      if (client.sessionId !== this.state.hostId) {
        return this.sendError(client, "UNAUTHORIZED", "Hanya Streamer yang dapat mengubah loadout.");
      }
      if (this.state.gamePhase !== "LOBBY") {
        return this.sendError(client, "INVALID_PHASE", "Loadout hanya bisa diubah di Lobby.");
      }

      const validChars = ["rookie", "speedy", "tanky"];
      const validWeapons = ["sword", "pistol"];

      if (payload && validChars.includes(payload.character)) {
        this.state.streamerConfig.character = payload.character;
      }
      if (payload && validWeapons.includes(payload.weapon)) {
        this.state.streamerConfig.weapon = payload.weapon;
      }
    });

    this.onMessage(ClientMessages.UPDATE_WHEEL, (client, payload: UpdateWheelPayload) => {
      if (this.isRateLimited(client.sessionId)) return;
      if (client.sessionId !== this.state.hostId) {
        return this.sendError(client, "UNAUTHORIZED", "Hanya Streamer yang dapat mengatur roda hukuman.");
      }
      if (this.state.gamePhase !== "LOBBY") {
        return this.sendError(client, "INVALID_PHASE", "Roda hanya bisa diubah di Lobby.");
      }
      if (!payload || !Array.isArray(payload.items)) {
        return this.sendError(client, "INVALID_PAYLOAD", "Format item roda tidak valid.");
      }

      const sanitized = payload.items
        .filter((item) => typeof item === "string")
        .map((item) => item.trim().slice(0, GAME_CONSTANTS.MAX_WHEEL_TEXT_LENGTH))
        .filter((item) => item.length > 0)
        .slice(0, GAME_CONSTANTS.MAX_WHEEL_ITEMS);

      if (sanitized.length < GAME_CONSTANTS.MIN_WHEEL_ITEMS) {
        return this.sendError(
          client,
          "MIN_ITEMS",
          `Minimal harus ada ${GAME_CONSTANTS.MIN_WHEEL_ITEMS} hukuman.`
        );
      }

      this.state.streamerConfig.wheelItems.clear();
      sanitized.forEach((item) => this.state.streamerConfig.wheelItems.push(item));
    });

    this.onMessage(ClientMessages.TOGGLE_READY, (client, payload: ToggleReadyPayload) => {
      if (this.isRateLimited(client.sessionId)) return;
      const player = this.state.players.get(client.sessionId);
      if (!player || player.role !== "VIEWER") return;
      if (this.state.gamePhase !== "LOBBY") return;

      player.isReady = Boolean(payload?.ready);
    });

    this.onMessage(ClientMessages.START_MATCH, (client) => {
      if (this.isRateLimited(client.sessionId, 300)) return;
      if (client.sessionId !== this.state.hostId) {
        return this.sendError(client, "UNAUTHORIZED", "Hanya Streamer yang bisa memulai game.");
      }
      if (this.state.gamePhase !== "LOBBY") return;

      if (this.state.streamerConfig.wheelItems.length < GAME_CONSTANTS.MIN_WHEEL_ITEMS) {
        return this.sendError(client, "WHEEL_INCOMPLETE", "Lengkapi minimal 3 hukuman terlebih dahulu.");
      }

      let viewerCount = 0;
      this.state.players.forEach((p) => {
        if (p.role === "VIEWER") viewerCount++;
      });

      if (viewerCount < 1) {
        return this.sendError(client, "NO_VIEWERS", "Minimal 1 Viewer harus bergabung untuk memulai.");
      }

      this.transitionToPhase("PREP");
    });

    this.onMessage(ClientMessages.RESTART_MATCH, (client) => {
      if (this.isRateLimited(client.sessionId, 300)) return;
      if (client.sessionId !== this.state.hostId) return;
      if (this.state.gamePhase !== "RESULT" && this.state.gamePhase !== "PREP") return;

      this.state.winner = "NONE";
      this.state.streamerConfig.wheelResultIndex = -1;
      this.state.streamerState.hp = GAME_CONSTANTS.STREAMER_MAX_HP;
      this.state.players.forEach((p) => {
        if (p.role === "VIEWER") p.isReady = false;
      });
      this.transitionToPhase("LOBBY");
    });
  }

  private transitionToPhase(nextPhase: "LOBBY" | "PREP" | "PLAYING" | "RESULT"): void {
    this.state.gamePhase = nextPhase;

    if (nextPhase === "LOBBY") {
      this.state.timer = GAME_CONSTANTS.PREP_DURATION_SEC;
    } else if (nextPhase === "PREP") {
      this.state.timer = GAME_CONSTANTS.PREP_DURATION_SEC;
    } else if (nextPhase === "PLAYING") {
      this.state.timer = GAME_CONSTANTS.MATCH_DURATION_SEC;
    }

    this.broadcast(ServerMessages.MATCH_PHASE_CHANGED, {
      phase: nextPhase,
      timestamp: Date.now()
    });
    console.log(`[TrapRoom:${this.state.roomCode}] Phase changed to ${nextPhase}`);
  }

  private updateSimulation(dt: number): void {
    if (this.state.gamePhase === "PREP") {
      this.state.timer = Math.max(0, this.state.timer - dt);
      if (this.state.timer <= 0) {
        this.transitionToPhase("PLAYING");
      }
    } else if (this.state.gamePhase === "PLAYING") {
      this.state.timer = Math.max(0, this.state.timer - dt);
      if (this.state.timer <= 0) {
        this.state.winner = "VIEWERS";
        this.transitionToPhase("RESULT");
      }
    }
  }
}

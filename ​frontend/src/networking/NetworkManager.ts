import { Client, Room } from "colyseus.js";
import {
  ClientMessages,
  ErrorMessagePayload,
  JoinOptions,
  SelectLoadoutPayload,
  ServerMessages,
  ToggleReadyPayload,
  UpdateWheelPayload
} from "@trap-room/shared";

const HTTP_URL = import.meta.env.VITE_SERVER_HTTP_URL || "http://localhost:2567";
const WS_URL = import.meta.env.VITE_SERVER_WS_URL || "ws://localhost:2567";

const RECONNECT_TOKEN_KEY = "trap_room_reconnect_token";

export class NetworkManager {
  private client: Client;
  public room: Room | null = null;
  public onStateUpdated?: (state: any) => void;
  public onErrorReceived?: (err: ErrorMessagePayload) => void;
  public onDisconnected?: () => void;

  constructor() {
    this.client = new Client(WS_URL);
  }

  public async checkServerHealth(): Promise<boolean> {
    try {
      const res = await fetch(`${HTTP_URL}/health`);
      return res.ok;
    } catch {
      return false;
    }
  }

  public async createStreamerRoom(playerName: string): Promise<Room> {
    const options: JoinOptions = {
      name: playerName,
      role: "STREAMER"
    };
    const room = await this.client.create("trap_room", options);
    this.bindRoomEvents(room);
    return room;
  }

  public async joinViewerRoom(playerName: string, roomCode: string): Promise<Room> {
    const cleanCode = roomCode.trim().toUpperCase();
    const lookupRes = await fetch(`${HTTP_URL}/api/rooms/${encodeURIComponent(cleanCode)}`);
    if (!lookupRes.ok) {
      const data = await lookupRes.json().catch(() => ({}));
      throw new Error(data.error || "Room tidak ditemukan.");
    }

    const { roomId } = await lookupRes.json();
    const options: JoinOptions = {
      name: playerName,
      role: "VIEWER",
      roomCode: cleanCode
    };

    const room = await this.client.joinById(roomId, options);
    this.bindRoomEvents(room);
    return room;
  }

  public async tryReconnect(): Promise<Room | null> {
    const token = sessionStorage.getItem(RECONNECT_TOKEN_KEY);
    if (!token) return null;

    try {
      const room = await this.client.reconnect(token);
      this.bindRoomEvents(room);
      return room;
    } catch {
      sessionStorage.removeItem(RECONNECT_TOKEN_KEY);
      return null;
    }
  }

  private bindRoomEvents(room: Room): void {
    this.room = room;
    if (room.reconnectionToken) {
      sessionStorage.setItem(RECONNECT_TOKEN_KEY, room.reconnectionToken);
    }

    room.onStateChange((state) => {
      this.onStateUpdated?.(state);
    });

    room.onMessage(ServerMessages.ERROR_MSG, (payload: ErrorMessagePayload) => {
      this.onErrorReceived?.(payload);
    });

    room.onLeave((code) => {
      if (code === 1000) {
        sessionStorage.removeItem(RECONNECT_TOKEN_KEY);
      }
      this.room = null;
      this.onDisconnected?.();
    });
  }

  public selectLoadout(payload: SelectLoadoutPayload): void {
    this.room?.send(ClientMessages.SELECT_LOADOUT, payload);
  }

  public updateWheel(payload: UpdateWheelPayload): void {
    this.room?.send(ClientMessages.UPDATE_WHEEL, payload);
  }

  public toggleReady(payload: ToggleReadyPayload): void {
    this.room?.send(ClientMessages.TOGGLE_READY, payload);
  }

  public startMatch(): void {
    this.room?.send(ClientMessages.START_MATCH);
  }

  public restartMatch(): void {
    this.room?.send(ClientMessages.RESTART_MATCH);
  }

  public async leaveRoom(): Promise<void> {
    sessionStorage.removeItem(RECONNECT_TOKEN_KEY);
    if (this.room) {
      await this.room.leave(true);
      this.room = null;
    }
  }
}

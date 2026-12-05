import { NetworkManager } from "../networking/NetworkManager";
import { StreamerCharacterId, WeaponId } from "@trap-room/shared";

export class UIManager {
  private network: NetworkManager;
  private localReady = false;

  constructor(network: NetworkManager) {
    this.network = network;
    this.bindDOMEvents();
  }

  public showToast(message: string): void {
    const container = document.getElementById("toast-container");
    if (!container) return;

    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
      toast.remove();
    }, 3500);
  }

  public setServerStatus(online: boolean): void {
    const el = document.getElementById("server-status");
    if (!el) return;
    el.textContent = online ? "● Server Online" : "● Server Offline";
    el.className = `status-pill ${online ? "online" : "offline"}`;
  }

  public switchScreen(screenId: string): void {
    document.querySelectorAll(".screen").forEach((el) => {
      el.classList.remove("active");
    });
    document.getElementById(screenId)?.classList.add("active");
  }

  private getPlayerName(): string {
    const input = document.getElementById("input-player-name") as HTMLInputElement;
    return input?.value.trim() || "";
  }

  private bindDOMEvents(): void {
    document.getElementById("btn-play-streamer")?.addEventListener("click", async () => {
      const name = this.getPlayerName();
      if (name.length < 2) {
        return this.showToast("Masukkan nama minimal 2 karakter.");
      }

      try {
        await this.network.createStreamerRoom(name);
      } catch (err: any) {
        this.showToast(err?.message || "Gagal membuat room.");
      }
    });

    document.getElementById("btn-join-viewer")?.addEventListener("click", async () => {
      const name = this.getPlayerName();
      const codeInput = document.getElementById("input-room-code") as HTMLInputElement;
      const roomCode = codeInput?.value.trim().toUpperCase() || "";

      if (name.length < 2) {
        return this.showToast("Masukkan nama minimal 2 karakter.");
      }
      if (roomCode.length < 4) {
        return this.showToast("Masukkan kode room yang valid.");
      }

      try {
        this.localReady = false;
        await this.network.joinViewerRoom(name, roomCode);
      } catch (err: any) {
        this.showToast(err?.message || "Gagal bergabung ke room.");
      }
    });

    document.getElementById("copy-room-code")?.addEventListener("click", () => {
      const code = document.getElementById("display-streamer-code")?.textContent || "";
      if (code && code !== "------") {
        navigator.clipboard?.writeText(code);
        this.showToast(`Kode room ${code} disalin!`);
      }
    });

    document.querySelectorAll("#character-selector .select-card").forEach((btn) => {
      btn.addEventListener("click", () => {
        const char = btn.getAttribute("data-char") as StreamerCharacterId;
        const weapon =
          (document
            .querySelector("#weapon-selector .select-card.active")
            ?.getAttribute("data-weapon") as WeaponId) || "sword";
        this.network.selectLoadout({ character: char, weapon });
      });
    });

    document.querySelectorAll("#weapon-selector .select-card").forEach((btn) => {
      btn.addEventListener("click", () => {
        const weapon = btn.getAttribute("data-weapon") as WeaponId;
        const char =
          (document
            .querySelector("#character-selector .select-card.active")
            ?.getAttribute("data-char") as StreamerCharacterId) || "rookie";
        this.network.selectLoadout({ character: char, weapon });
      });
    });

    document.getElementById("btn-add-wheel")?.addEventListener("click", () => {
      const input = document.getElementById("input-wheel-item") as HTMLInputElement;
      const text = input?.value.trim();
      if (!text || !this.network.room) return;

      const currentItems: string[] = Array.from(
        this.network.room.state.streamerConfig?.wheelItems || []
      );
      currentItems.push(text);
      this.network.updateWheel({ items: currentItems });
      input.value = "";
    });

    document.getElementById("btn-start-match")?.addEventListener("click", () => {
      this.network.startMatch();
    });

    document.getElementById("btn-leave-streamer")?.addEventListener("click", async () => {
      await this.network.leaveRoom();
      this.switchScreen("screen-menu");
    });

    document.getElementById("btn-leave-viewer")?.addEventListener("click", async () => {
      await this.network.leaveRoom();
      this.switchScreen("screen-menu");
    });

    document.getElementById("btn-toggle-ready")?.addEventListener("click", () => {
      this.localReady = !this.localReady;
      this.network.toggleReady({ ready: this.localReady });
    });

    document.getElementById("btn-back-to-lobby")?.addEventListener("click", () => {
      this.network.restartMatch();
    });

    document.getElementById("btn-how-to-play")?.addEventListener("click", () => {
      document.getElementById("modal-howto")?.classList.remove("hidden");
    });

    document.getElementById("btn-close-howto")?.addEventListener("click", () => {
      document.getElementById("modal-howto")?.classList.add("hidden");
    });
  }

  public syncState(state: any): void {
    const room = this.network.room;
    if (!room || !state) return;

    const mySessionId = room.sessionId;
    const isHost = state.hostId === mySessionId;

    if (state.gamePhase === "LOBBY") {
      this.switchScreen(isHost ? "screen-streamer-lobby" : "screen-viewer-lobby");
    } else {
      this.switchScreen("screen-match-active");
      const phaseBadge = document.getElementById("active-phase-badge");
      const roleInfo = document.getElementById("active-role-info");
      const timerDisplay = document.getElementById("active-timer-display");
      const backBtn = document.getElementById("btn-back-to-lobby");

      if (phaseBadge) phaseBadge.textContent = `FASE: ${state.gamePhase}`;
      if (roleInfo) {
        roleInfo.textContent = isHost
          ? `Kamu bermain sebagai STREAMER (${state.streamerConfig.character.toUpperCase()} • ${state.streamerConfig.weapon.toUpperCase()})`
          : `Kamu bermain sebagai VIEWER (Tactical Mode)`;
      }
      if (timerDisplay) timerDisplay.textContent = `${Math.ceil(state.timer)}s`;
      if (backBtn) {
        backBtn.classList.toggle("hidden", !isHost);
      }
      return;
    }

    const streamerCodeEl = document.getElementById("display-streamer-code");
    const viewerCodeEl = document.getElementById("display-viewer-code");
    if (streamerCodeEl) streamerCodeEl.textContent = state.roomCode;
    if (viewerCodeEl) viewerCodeEl.textContent = state.roomCode;

    document.querySelectorAll("#character-selector .select-card").forEach((btn) => {
      btn.classList.toggle(
        "active",
        btn.getAttribute("data-char") === state.streamerConfig.character
      );
    });
    document.querySelectorAll("#weapon-selector .select-card").forEach((btn) => {
      btn.classList.toggle(
        "active",
        btn.getAttribute("data-weapon") === state.streamerConfig.weapon
      );
    });

    const wheelListEl = document.getElementById("wheel-items-list");
    if (wheelListEl) {
      wheelListEl.innerHTML = "";
      const items: string[] = Array.from(state.streamerConfig.wheelItems || []);
      items.forEach((item, index) => {
        const li = document.createElement("li");
        const span = document.createElement("span");
        span.textContent = `${index + 1}. ${item}`;
        li.appendChild(span);

        if (isHost && items.length > 3) {
          const delBtn = document.createElement("button");
          delBtn.textContent = "✕";
          delBtn.title = "Hapus item";
          delBtn.onclick = () => {
            const updated = items.filter((_, i) => i !== index);
            this.network.updateWheel({ items: updated });
          };
          li.appendChild(delBtn);
        }
        wheelListEl.appendChild(li);
      });
    }

    const players: any[] = [];
    state.players.forEach((p: any) => players.push(p));

    const countText = String(players.length);
    const sCount = document.getElementById("streamer-player-count");
    const vCount = document.getElementById("viewer-player-count");
    if (sCount) sCount.textContent = countText;
    if (vCount) vCount.textContent = countText;

    const renderPlayerItems = (ulId: string) => {
      const ul = document.getElementById(ulId);
      if (!ul) return;
      ul.innerHTML = "";

      players.forEach((p) => {
        const li = document.createElement("li");
        const badge = p.role === "STREAMER" ? "🎥 Streamer" : "🎯 Viewer";
        const status =
          p.role === "STREAMER" ? "HOST" : p.isReady ? "✅ Siap" : "⏳ Menunggu";
        const conn = p.connected ? "" : " (Reconnecting...)";

        li.innerHTML = `<span><strong>${p.name}</strong> <small>(${badge})</small>${conn}</span><span>${status}</span>`;
        ul.appendChild(li);
      });
    };

    renderPlayerItems("streamer-player-list");
    renderPlayerItems("viewer-player-list");

    const me = state.players.get(mySessionId);
    if (me && me.role === "VIEWER") {
      this.localReady = Boolean(me.isReady);
      const readyBtn = document.getElementById("btn-toggle-ready");
      if (readyBtn) {
        readyBtn.textContent = this.localReady ? "⏳ Batalkan Siap" : "✅ Tandai Siap";
        readyBtn.className = this.localReady ? "btn btn-secondary" : "btn btn-primary";
      }
    }
  }
}

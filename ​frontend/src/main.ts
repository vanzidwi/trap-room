import "./style.css";
import { NetworkManager } from "./networking/NetworkManager";
import { UIManager } from "./ui/UIManager";

async function bootstrap(): Promise<void> {
  const network = new NetworkManager();
  const ui = new UIManager(network);

  network.onStateUpdated = (state) => {
    ui.syncState(state);
  };

  network.onErrorReceived = (err) => {
    ui.showToast(`⚠️ ${err.message}`);
  };

  network.onDisconnected = () => {
    ui.showToast("Koneksi ke room terputus.");
    ui.switchScreen("screen-menu");
  };

  const isOnline = await network.checkServerHealth();
  ui.setServerStatus(isOnline);

  if (isOnline) {
    const recoveredRoom = await network.tryReconnect();
    if (recoveredRoom) {
      ui.showToast("Berhasil tersambung kembali ke room!");
    }
  }
}

bootstrap();

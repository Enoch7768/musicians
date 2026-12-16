import "./styles.css";
import { openSongLibrary } from "./storage.js";

const connectionStatus = document.querySelector<HTMLElement>("#connection-status");
let localLibraryStatus = "Opening local library…";

function updateConnectionStatus(): void {
  if (!connectionStatus) return;
  const network = navigator.onLine ? "Online" : "Offline";
  connectionStatus.textContent = localLibraryStatus === "ready"
    ? `${network} · local song library ready`
    : localLibraryStatus === "error"
      ? `${network} · local library unavailable`
      : `${network} · opening local library…`;
}

window.addEventListener("online", updateConnectionStatus);
window.addEventListener("offline", updateConnectionStatus);
updateConnectionStatus();

void openSongLibrary().then((repository) => {
  localLibraryStatus = "ready";
  window.addEventListener("pagehide", () => repository.close(), { once: true });
  updateConnectionStatus();
}).catch((error: unknown) => {
  localLibraryStatus = "error";
  console.error("Local song library could not be opened", error);
  updateConnectionStatus();
});

const isTauriDesktop = "__TAURI_INTERNALS__" in window;

if ("serviceWorker" in navigator && import.meta.env.PROD && !isTauriDesktop) {
  window.addEventListener("load", () => {
    void navigator.serviceWorker.register("./sw.js").catch((error: unknown) => {
      console.error("Service worker registration failed", error);
    });
  });
}

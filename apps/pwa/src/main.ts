import "./styles.css";

const connectionStatus = document.querySelector<HTMLElement>("#connection-status");

function updateConnectionStatus(): void {
  if (!connectionStatus) return;
  connectionStatus.textContent = navigator.onLine
    ? "Ready · changes stay on this device"
    : "Offline · your workspace is still available";
}

window.addEventListener("online", updateConnectionStatus);
window.addEventListener("offline", updateConnectionStatus);
updateConnectionStatus();

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    void navigator.serviceWorker.register("./sw.js").catch((error: unknown) => {
      console.error("Service worker registration failed", error);
    });
  });
}

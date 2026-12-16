import "./styles.css";
import { SongbookApp } from "./app.js";
import { openSongLibrary } from "./storage.js";

const root = document.querySelector<HTMLElement>("#app");
if (!root) throw new Error("The application root is missing.");

const isTauriDesktop = "__TAURI_INTERNALS__" in window;

root.innerHTML = `<main class="boot-screen"><span class="brand-mark">♪</span><p>Opening your music workspace…</p></main>`;

void openSongLibrary(isTauriDesktop)
  .then((repository) => new SongbookApp(repository, root))
  .catch((error: unknown) => {
    console.error("Local song library could not be opened", error);
    root.innerHTML = `<main class="boot-screen boot-error"><span class="brand-mark">!</span><h1>Your library couldn't open</h1><p>${error instanceof Error ? error.message : "The local database is unavailable."}</p><button class="primary-button" type="button">Try again</button></main>`;
    root
      .querySelector("button")
      ?.addEventListener("click", () => window.location.reload());
  });

if ("serviceWorker" in navigator && import.meta.env.PROD && !isTauriDesktop) {
  window.addEventListener("load", () => {
    void navigator.serviceWorker.register("./sw.js").catch((error: unknown) => {
      console.error("Service worker registration failed", error);
    });
  });
}

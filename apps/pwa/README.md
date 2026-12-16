# PWA shell

The PWA is the shared web application surface for browsers and the Tauri desktop wrapper.

## Commands

From the repository root:

```powershell
pnpm --filter @musicians/pwa dev
pnpm --filter @musicians/pwa build
pnpm --filter @musicians/pwa preview
```

The shell is deliberately framework-free TypeScript + DOM. Keep music theory and application logic in shared packages; do not place business rules in page code.

The service worker caches only the app shell and same-origin static GET requests. It does not cache audio uploads, API requests, or arbitrary cross-origin content. Review cache versioning whenever shell assets or offline behavior change.

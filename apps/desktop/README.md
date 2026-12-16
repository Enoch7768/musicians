# Windows desktop shell

The desktop wrapper uses Tauri 2 and loads the shared PWA build. It currently requests only the default core window permissions; filesystem, shell, network and credential capabilities must be added individually when a feature needs them.

## Prerequisites

- Node.js 26.15.0 and pnpm 12.28.0
- Rust stable with the `x86_64-pc-windows-msvc` target
- Microsoft C++ Build Tools with **Desktop development with C++**
- Microsoft Edge WebView2 Runtime

## Commands

From the repository root:

```powershell
pnpm desktop:dev
pnpm desktop:build
```

The initial shell disables installer bundling until product icons, installer policy and signing decisions are ready. A successful `tauri:build` still needs verification on the target Windows environment.

# Security Policy

## Scope

Musician's Notebook is intended to be local-first. Local songbooks and recordings should remain on the user's device unless the user explicitly exports or submits them to an online service. Groq and external song-search integrations are optional network features.

## Reporting a vulnerability

Please do not publish exploitable details in a public issue. Use GitHub's private vulnerability reporting for this repository if enabled. Otherwise contact the repository owner privately through GitHub and include:

- Affected version or commit.
- Platform and reproduction steps.
- Impact and any required attacker privileges.
- A minimal proof of concept, avoiding real personal data.

Do not include API keys, private recordings, personal songbooks, or other secrets in reports.

## Security requirements for implementation

1. Never commit API keys, tokens, signing secrets, local databases, recordings, or personal backups.
2. Never embed a shared Groq API key in frontend code, source maps, PWA assets, or distributable binaries.
3. On Windows, store a user's Groq key in OS-protected credential storage where feasible.
4. In a browser PWA, a user-provided key must be explicitly configured and held in memory for the active session by default. Explain that browser-side keys cannot be made secret from the device owner or browser extensions.
5. Use HTTPS for remote requests and validate response schemas and content types.
6. Apply strict file size, duration, format, and decompression limits to imported files.
7. Treat lyrics, chart text, filenames, metadata, and AI output as untrusted input.
8. Prevent path traversal and archive extraction outside the selected application data directory.
9. Avoid logging secrets, full lyrics, audio payloads, or sensitive local file paths.
10. Keep dependencies pinned with lockfiles and review advisories before release.
11. Apply a restrictive Content Security Policy to the PWA and a narrow Tauri capability/permission allowlist to desktop.
12. Validate external URLs and never render imported HTML as trusted application markup.
13. Make data deletion and backup behavior explicit; never upload local content silently.

## Data handling

The app must explain exactly what is sent to Groq or a song-search provider before the first use. Audio sent for transcription leaves the device and is subject to the provider's current terms and retention policy. Provide a local-only mode that disables all network integrations.

## Release gate

A release is blocked by a known critical/high severity vulnerability, exposed secret, unsafe archive extraction path, silent network upload, or unreviewed permission expansion.

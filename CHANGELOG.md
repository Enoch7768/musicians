# Changelog

All notable changes to this project will be documented here.

The project is currently at the documentation-first foundation stage. No application release has been published.

## Unreleased

- Added the initial installable PWA shell (Vite, manifest, offline app-shell service worker) and Tauri 2 Windows desktop wrapper with minimal capabilities.
- Selected a framework-free TypeScript + DOM UI approach and added a Windows Phase 0 verification script.

- Established product requirements, architecture proposal, music theory specification, data model, audio/transcription plan, security policy, testing strategy, implementation phases, and agent handoff guidance.

- Added the initial pnpm/TypeScript workspace skeleton and Phase 0 repository/toolchain audit. No application feature release is included.

- Extended borrowed-chord analysis to parallel-mode seventh chords and corrected Roman/Nashville quality markers for seventh-chord types.
- Added bounded secondary leading-tone chord classification for diminished triads and diminished-family seventh chords, with regression cases.

- Added `analyzeHarmonicProgression` for immediate target-root resolution context on secondary dominant and secondary leading-tone candidates; test source covers resolved, unresolved and end-of-progression cases.

- Expanded borrowed triad/seventh matching to alternate supported scale collections, including harmonic minor and melodic minor; results expose the source scale and direction.

- Added chord-only key-centre suggestions across all twelve major and natural-minor keys, with evidence counts, confidence and explicit limits.

- Added section-aware key-centre comparison to distinguish stable sections, sustained-change candidates, temporary tonicization candidates and ambiguous/insufficient evidence.

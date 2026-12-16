# Instructions for Coding Agents

This file applies to the entire repository.

## Required reading

Before implementation, read:

- README.md
- docs/AGENT_HANDOFF.md
- docs/PRD.md
- docs/ARCHITECTURE.md
- docs/IMPLEMENTATION_PLAN.md
- docs/PHASE_0_AUDIT.md
- docs/MUSIC_THEORY_SPEC.md
- docs/SONG_DATA_MODEL.md
- docs/AUDIO_AND_TRANSCRIPTION.md
- docs/TESTING.md
- docs/DECISIONS.md
- SECURITY.md

## Non-negotiable rules

1. Follow the confirmed product decisions in docs/DECISIONS.md and docs/PRD.md.
2. Start at the earliest incomplete phase in docs/IMPLEMENTATION_TRACKER.md. Do not skip prerequisites.
3. Inspect the repository, current branch, git status and recent history before changing files.
4. Do not claim functionality, test results, accuracy, or completion without implementation and evidence.
5. Music theory and transposition must be deterministic and independently tested; never delegate their correctness to an LLM.
6. Never promise perfect AI transcription. Mark uncertain words/chords and require musician review.
7. Never expose a Groq key in browser code, PWA assets, logs, commits or distributed frontend bundles.
8. Do not add cloud sync, accounts, telemetry, silent uploads or a backend without maintainer approval.
9. Preserve local user data and backup compatibility.
10. Keep CI minimal, relevant and reproducible. Do not add live Groq calls to ordinary CI.
11. Update documentation, decisions and the implementation tracker with each completed milestone.
12. Ask before changing product scope, licensing, storage model, platform targets or provider strategy.

## Handoff

At the end of a task, record the commit, exact commands and test outcomes, known issues, and next task in docs/IMPLEMENTATION_TRACKER.md and the session summary. A future agent must be able to continue without chat history.

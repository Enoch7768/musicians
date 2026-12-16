# Contributing

Thanks for helping build Musician's Notebook.

## Before changing code

1. Read [README.md](README.md), [PRD](docs/PRD.md), [Architecture](docs/ARCHITECTURE.md), and [Agent handoff](docs/AGENT_HANDOFF.md).
2. Check [the implementation tracker](docs/IMPLEMENTATION_TRACKER.md) and current Git history.
3. Identify the smallest coherent change and its acceptance criteria.
4. Preserve user data and existing behavior unless a documented decision authorizes a change.

## Development principles

- TypeScript strict mode; avoid `any` unless isolated and justified.
- Keep music theory logic pure, deterministic, and independent of UI frameworks.
- Keep platform adapters outside shared domain packages.
- Prefer small, testable modules and explicit types.
- Do not add dependencies for functionality that can be implemented safely with platform APIs.
- Do not add telemetry, analytics, accounts, cloud sync, or background uploads without an explicit product decision.
- Never treat Groq output as authoritative music theory.
- Do not claim test, build, accessibility, or accuracy results that were not actually run.

## Pull requests

A change should include:

- A clear problem statement and scope.
- Tests for changed behavior.
- Updated documentation and tracker.
- Migration and backup compatibility notes where relevant.
- Security and privacy impact notes for network, file, microphone, or storage changes.

Keep CI focused on type checking, linting, unit tests, build verification, and targeted provider-contract tests. Do not add expensive or unrelated CI workflows.

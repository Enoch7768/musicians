# Release Checklist

Do not publish a release until the applicable items are verified.

## Product and functionality

- [ ] Release scope matches PRD and tracker.
- [ ] All advertised features are implemented on the advertised platform.
- [ ] Known limitations are documented.
- [ ] No placeholder controls or fake success states remain.

## Correctness

- [ ] Music theory test suite passes.
- [ ] Transposition and notation edge cases pass.
- [ ] Song data migration and backup round trips pass.
- [ ] Audio evaluation report is attached.
- [ ] Tuner reference-frequency tests pass.
- [ ] Metronome drift and latency measurements are documented.

## Security and privacy

- [ ] No secrets in source, bundles, logs or release artifacts.
- [ ] Groq key storage and PWA disclosure verified.
- [ ] External network calls are user-initiated and disclosed.
- [ ] Archive import safety tests pass.
- [ ] Dependency and vulnerability review completed.
- [ ] Desktop capabilities and PWA CSP reviewed.

## Platform

- [ ] Windows clean-install and upgrade tested.
- [ ] PWA install, offline launch and storage behavior tested on supported mobile browsers.
- [ ] Microphone permission denial and recovery tested.
- [ ] Backup export/import tested on both platform types.

## Accessibility and design

- [ ] Dark and light theme contrast checked.
- [ ] Keyboard navigation and visible focus checked.
- [ ] Screen-reader names and semantic structure checked.
- [ ] Reduced-motion behavior checked.
- [ ] Phone, tablet and desktop layouts checked.

## Release artifacts

- [ ] Version and changelog updated.
- [ ] License and third-party notices included.
- [ ] README installation and backup instructions accurate.
- [ ] Release notes and known limitations published.
- [ ] Test report identifies commit SHA and environment.

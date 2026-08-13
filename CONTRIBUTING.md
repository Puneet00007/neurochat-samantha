# Contributing to Nanban

First: thank you. You're helping build something people may talk to on their worst days.
That carries responsibility — these rules exist for that reason.

## The three laws of this repo

1. **Safety before features.** Any PR that touches the persona, crisis protocol, risk
   detection, or data handling must say explicitly how it was tested for safety.
2. **Privacy before convenience.** No telemetry, no trackers, no "anonymous analytics",
   no sending user text anywhere the user didn't explicitly choose. On-device first.
3. **Honesty before marketing.** UI copy never overclaims. We are a companion, not a
   therapist. Disclaimers stay visible.

## Dev setup

```bash
npm run setup
npm run api     # terminal 1 → :8081
npm run web     # terminal 2 → :8080
```

## How to contribute

1. Check `docs/ROADMAP.md` and open/claimed issues.
2. Small, focused PRs. Describe: what, why, how tested (include safety tests when relevant).
3. Code style: TypeScript on the frontend, modern ESM on the backend, Tailwind for styles.
4. If you change `lib/persona.ts` or `server.js` safety strings: bump the safety eval
   checklist and say so in the PR. **Never weaken the crisis rules.**
5. New helplines: verify the number from an official source and link the source in the PR.
6. No romantic/sexual companion features, no engagement hacks, no dark patterns. Hard no.

## Ideas we'd especially love

- Scripted red-team/eval banks (crisis, breadcrumbs, coded language, multilingual)
- Tamil / Hinglish prompt quality reviews by native speakers
- Memory v2 (narrative summaries, association graph)
- Streaming responses, better small-model behavior
- Write-ups from real users (what felt human, what felt off)

## Community

Be kind. This project touches mental health: assume good faith, no flame wars. Maintainers
may remove content that endangers users. (Full Code of Conduct: Contributor Covenant 2.1
applies to all spaces.)

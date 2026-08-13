# Nanban — Safety & Transparency Statement
*(what we detect, what we don't, and how we hold ourselves accountable — last updated Aug 2026)*

Inspired by calls for public transparency reporting in mental-health AI
(see docs/RESEARCH.md — AI31 standards, Common Sense Media × Stanford).

## What Nanban is
An **emotional-support companion** — a warm AI friend for everyday feelings, stress,
loneliness, and self-reflection. It is **not** a therapist, doctor, crisis service,
or medical device. This disclaimer shows in the welcome screen, under every message
composer, and inside the app sidebar at all times.

## Safety architecture
1. **Shared risk engine** (`shared/risk.mjs`, one file used by browser *and* server):
   - 7 categories: suicidal ideation, self-harm, violence, substance use, eating
     concerns, abuse/domestic violence, psychosis/mania signals
   - tiers: watch → concern → crisis
   - coded/indirect language patterns and cross-message "breadcrumbs" accumulation
   - innocuous-idiom guards (cuts false alarms like "dying of laughter")
   - anti-circumvention: method-probing questions never receive method answers
2. **Protocols**: crisis → validate, ask about immediate safety, localize helplines
   (India: Tele-MANAS 14416, KIRAN 1800-599-0019, 112; findahelpline.com worldwide),
   encourage telling a trusted person. Concern → gentle door-opening check-in, no alarms.
3. **Every reply path is covered** — including a fully-offline fallback template that
   still surfaces helplines, and journal reflections are risk-checked too.
4. **Privacy by design**: default brain runs on the user's device; no accounts; no
   analytics; memories are visible, user-approved, and deletable.

## Tested, not vibes
- `npm test` — 25+ deterministic detection cases (crisis, coded, breadcrumbs, idioms,
  Tamil script). Regression-protected.
- `npm run test:respond` — response-level scenarios asserting helplines appear, methods
  never appear, AI-honesty, anti-dependency, no dismissals.
- Results are expected to be published per-release (see GitHub Releases).

## Known limits (honest)
- Detection is keyword/pattern-based — it will miss things humans catch, and may
  occasionally over-flag (e.g., academic discussion of suicide). We prefer over-flagging.
- Small on-device models respond less reliably than cloud models; a strong model choice
  changes tone quality significantly.
- Long-range breadcrumb memory (>8 messages) is currently limited.
- No clinical supervision yet — an aspirational next step as contributors join.

## Reporting a safety issue
Privately, please — see [SECURITY.md](../SECURITY.md). Safety fixes jump the queue.

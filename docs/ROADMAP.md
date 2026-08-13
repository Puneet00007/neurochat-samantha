# Nanban Roadmap
Derived from user research — see [RESEARCH.md](RESEARCH.md). Ordered by **impact ÷ effort**.
Labels: 🧠 feel · 🛡 safety · 🧰 tooling · 🌍 reach

## ✅ Done (v0.4) — the "feel real" release
- 🧠 **Proactive care** — date-aware follow-ups extracted from chat ("exams were today —
  how'd it go?"), asked gently at the right time, never with guilt
- 🧠 **Personality-adaptive replies** — long/detailed ↔ very brief writer detection and
  emotionally-loaded session sensing; reply depth mirrors the person
- 🧠 **Fading memory + lossless archive** — kept memories cap at 30, overflow archived
  (never deleted)
- 🧠 **Voice call mode** — hands-free, full-screen orb; speaks **sentence-by-sentence as it
  streams**, auto-listens when done, **barge-in** to interrupt
- 🌍 **Tamil depth v1** — native-script risk patterns, `ta-IN` speech config, Tamil-first mode
- 🧰 **Response-level safety evals** (`npm run test:respond`) — asserts on actual replies:
  helplines present, methods absent, AI-honesty, anti-dependency
- 📱 **PWA** — installable; app-shell cached for instant loads
- 📄 **docs/TRANSPARENCY.md** — public safety & transparency statement

## ✅ Done (v0.3)
- 🧠 **Memory v2** — onboarding (name + "what are you carrying"), a rolling **narrative
  "story so far"** maintained in the background, and a **review flow**: new memories appear
  as pending with Keep / Forget buttons (badge in sidebar + gentle toast)
- 🧰 **Wellness tools hub** (sidebar → Wellness tools, 5 tabs):
  **Breathe** (4-7-8) · **Ground** (interactive 5-4-3-2-1 stepper) · **Thought record**
  (6-step CBT, saves to journal) · **Journal** (free-write, no bot friction, optional
  one-line reflection from Nanban) · **Mood** (14-day check-in trends + tallies)
- 🛡 Journal reflections run through the same risk engine — heavy entries raise support options

## ✅ Done (v0.2)
- ⚡ **Streaming replies** — tokens render word-by-word (WebLLM on-device *and* cloud-key path via the API)
- 🛡 **Risk engine v2** (`shared/risk.mjs`, one source of truth for client + server):
  7 risk categories · coded/indirect language · **breadcrumb accumulation across messages** ·
  innocuous-idiom guards · anti-circumvention for means-probing ("just curious…")
- 🧰 **Safety eval suite** (`npm test`) — 23 scripted detection cases in plain Node, CI-ready;
  regression protection for the most critical rule bank in the project
- 🛡 Concern-level soft check-in protocol (elevated-but-not-crisis distress gets a gentle,
  door-opening reply instead of either alarm or silence)

## ✅ Done (v0.1)
- ChatGPT/Gemini-quality UI (React + TS + Vite + Tailwind), dark warm theme, sidebar
- On-device private AI brain (WebLLM / Llama 3.2) + optional cloud keys (OpenAI/Groq/Gemini)
- Voice in (mic) + voice out (TTS), orb presence animation
- Crisis keyword detection (client + server) → calm protocol + Indian helpline banner
- Transparent, deletable long-term memory (bullet facts)
- Mood check-in chips, breathing exercise, helpline directory
- Honest disclaimers; anonymous (no account)

## 🏗 Later (v0.5+)
7. 🧠 **Associative memory graph** — links between memories (person ↔ event ↔ feeling);
    spreading-activation recall, SQLite first, no external DB. *L*
8. 🛡 **Clinician review pipeline + quarterly audits + public transparency report**. *L*
9. 🌍 **PWA/mobile shell** (installable, offline-first) · multi-persona packs (with boundaries)
10. 🧰 **Therapist bridge** (opt-in): weekly summary a user *chooses* to share with a human.
11. 🧰 Plugin/API surface (MCP server), themes, community persona prompts.

*S = small, M = medium, L = large.*

### Explicit non-goals (for everyone's safety & trust)
- No romantic/sexual companion mode. No engagement-maximizing tricks.
- No diagnosis, no treatment claims. No selling or training on user conversations.
- No accounts required for core use. Ever.

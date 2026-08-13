# 🫂 Nanban (நண்பன்) — a friend who listens

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)
[![On-device AI](https://img.shields.io/badge/AI-on--device%20·%20WebGPU-ff8a5c)](docs/ARCHITECTURE.md)
[![Safety tests](https://img.shields.io/badge/safety%20tests-25%2F25-success)](tests/risk.test.mjs)

**An open-source, privacy-first mental-wellness companion** — inspired by the warmth of *Her*,
built responsibly for real people. Text or talk; it listens without judgement, remembers what
matters (transparently — you can see and delete every memory), and treats your safety as the
spec, not a feature.

> ⚕️ **Nanban is an AI companion for emotional support — not a therapist, not a medical service,
> and never a replacement for one.** In crisis (India): **Tele-MANAS 14416** (free, 24×7) · KIRAN
> 1800-599-0019 · Emergency 112 · Worldwide: findahelpline.com

---

## ✨ Why this exists

Most companion apps optimize for engagement and store your most vulnerable words on their
servers (see Replika's FTC complaint). Most wellness apps feel clinical. Nanban's stance:

- 🔒 **Radical privacy** — the default brain runs **entirely on your device** (WebGPU). Your
  conversations never leave it. No account. No tracking. Works offline.
- 🧠 **Honest memory, reviewed by you** — Nanban remembers between sessions (facts + a rolling
  "story so far"), and *new memories ask your permission* before they're kept. See, keep, or
  delete anything, any time.
- 💬 **Streaming replies + voice calls** — word-by-word responses, and a hands-free call mode
  with sentence-by-sentence speech and barge-in. It feels like a conversation, not a chatbot.
- 🫶 **Proactive care** — mention exams on Friday, and Friday-ish Nanban softly asks how they
  went. No guilt, just care.
- 🛡 **Safety as architecture** — a shared 7-category risk engine (client *and* server) with
  coded-language detection, cross-message breadcrumb tracking, and calm care-first protocols
  with localized helplines. `npm test` + `npm run test:respond` keep it honest.
- 🧰 **Wellness tools** — 4-7-8 breathing, 5-4-3-2-1 grounding, CBT thought records, free
  journaling, and 14-day mood trends.
- 🌱 **Anti-dependency by design** — success is that you need us *less*. Nanban actively
  encourages real-world connection and celebrates "graduating" to human help.
- 📱 **Installable PWA** · 🌍 Tamil & Hinglish friendly.

## 🧰 Stack

| Layer | Tech |
|---|---|
| Frontend | React 18 · TypeScript · Vite · Tailwind CSS v4 |
| On-device AI | WebLLM (Llama 3.2 3B/1B via WebGPU) — free, private, offline |
| Backend | Node + Express (state, cloud-key bridge, safety net) |
| Optional cloud | OpenAI · Groq · Gemini (OpenAI-compatible, your key) |
| Voice | Web Speech API (STT + TTS) |

## 🚀 Quick start

```bash
git clone https://github.com/<you>/nanban.git && cd nanban
npm run setup        # installs backend + frontend deps

# terminal 1 — API (port 8081)
npm run api

# terminal 2 — web app (port 8080)
npm run web
```

Open **http://localhost:8080** in Chrome/Edge. First message downloads the on-device brain
once (~1.8 GB default; pick ~0.8 GB "Lighter" in ⚙️ Settings). After that it's instant & offline.

### Use a cloud brain instead (better quality)
Settings ⚙️ → AI brain → OpenAI / Groq / Gemini → paste your key (stored only in your browser).
Free tiers: [console.groq.com](https://console.groq.com) · [aistudio.google.com](https://aistudio.google.com)

## 🌍 Deploy your own (public URL)

One Node process serves the built web app **and** the API from a single port — deploy it almost anywhere:

- **Render (free, one-click):** this repo ships a [`render.yaml`](render.yaml) blueprint — push to GitHub, then Render → *New + → Blueprint* → pick the repo → Apply. Done.
- **Docker:** `docker build -t nanban . && docker run -p 8081:8081 nanban`
- **Any Node host:** build = `npm install && npm --prefix web install && npm --prefix web run build`, start = `node server.js`
- **Static-only** (Cloudflare Pages / Netlify / GitHub Pages): the default AI brain runs *in the visitor's browser*, so `web/dist` alone is a working app.

Full guide — including a public-deployment checklist for a mental-health tool, env vars, and static-mode trade-offs: **[docs/DEPLOY.md](docs/DEPLOY.md)**.

## 🗂 Project layout

```
nanban/
├── server.js            # Express API: safety filter, state, cloud-LLM bridge, offline fallback
├── shared/risk.mjs      # ★ risk engine v2 — single source of truth, runs in browser AND server
├── tests/               # risk.test.mjs (25-case safety spec) · respond.test.mjs (live evals)
├── render.yaml          # one-click Render blueprint  ·  Dockerfile  ·  .env.example
├── web/                 # React + TS + Vite + Tailwind app
│   └── src/
│       ├── App.tsx          # chat orchestration (streaming, memory, crisis UI, call mode)
│       ├── lib/engine.ts    # WebLLM on-device engine
│       ├── lib/persona.ts   # Nanban's soul + safety prompts
│       ├── lib/speech.ts    # voice in/out, streaming TTS
│       ├── lib/store.ts     # localStorage stores (memories, journal, moods, follow-ups)
│       └── components/      # Sidebar, Welcome, Message, Composer, CallOverlay, Tools, Modals, Orb
└── docs/                # ARCHITECTURE · DEPLOY · RESEARCH · ROADMAP · BUILD_GUIDE · TRANSPARENCY
```

## 🏛 Architecture (learn how it's built)

Every decision — the stack, the on-device brain, the shared safety engine, memory, voice, streaming, deployment — is explained as a learning guide with diagrams, a reading order, and exercises: **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**.

## 🛡 Safety design (please read before forking)

- Keyword-level crisis detection on **every** message (client + server) with a care-first
  protocol: validate → ask about immediate safety → helplines → stay present.
- Calm, persistent helpline banner on any detected risk (localized: India defaults, easily extended).
- Hard persona rules: no diagnosis, no medication advice, no means information, no claiming
  to be human, no guilt hooks.
- User control: view/delete all memories and chat data.

**Known limits (we say them out loud):** the risk engine is *pattern-based* — it catches direct
language, coded phrases, and accumulating "breadcrumbs" across messages, but it is not a
clinical-grade classifier and false negatives are possible. Small on-device models are less
reliable than large cloud models. Helplines default to India (worldwide fallback: findahelpline
.com). Nanban is **not clinically validated** — please test thoroughly before sharing with
vulnerable users, and localize helplines for your audience.

## 🗺 Status

v0.1 ► chat + on-device brain + memory + voice · v0.2 ► streaming + shared risk engine v2 ·
v0.3 ► memory review flow + wellness tools · v0.4 ► proactive follow-ups, call mode, Tamil
depth, PWA, deploy package. What's next → [ROADMAP](docs/ROADMAP.md).

## 🤝 Contributing

Contributions welcome — especially: safety evaluations, Tamil/multilingual prompt tuning,
memory v2, streaming, accessibility, and docs. Read
[CONTRIBUTING.md](CONTRIBUTING.md) and our safety-first rules, then check the
[ROADMAP](docs/ROADMAP.md). Good first issues will be tagged.

Report safety issues **privately** — see [SECURITY.md](SECURITY.md).

## 📜 License

MIT — see [LICENSE](LICENSE). The persona prompt and safety protocol are part of the project;
if you modify them, please keep the disclaimers visible.

---

*Built with care. If Nanban helps even one person feel heard at 2 a.m., it was worth it.*

# 🏛 Nanban Architecture & Learning Guide

> Read this if you want to understand **every decision** in this codebase — what was used, why, and how the pieces fit together. Written as a learning resource, not just docs.

**Fun fact:** the entire product — chat UI, on-device AI, voice call mode, crisis engine, memory system, wellness tools, PWA, server, tests — is **~3,600 lines of code**, plus exactly **one server dependency** (`express`). That's a deliberate lesson: modern web tooling lets one person ship a lot with a little.

---

## 1. The one-paragraph mental model

Nanban is a **local-first AI app**. The AI brain, the user's memories, journal, and mood history all live **in the user's browser** — the server is just an optional relay that exists for browsers that can't run the on-device model. This inverts the usual ChatGPT-style architecture (thin client, fat server) and it's the single most important idea in the project: *it makes privacy the default, hosting nearly free, and the app deployable as static files.*

---

## 2. Tech stack — what & why

| Layer | Choice | Why (the learning point) |
|---|---|---|
| UI framework | **React 18** + **TypeScript** | Industry standard; TS catches whole classes of bugs at build time. All state is plain React hooks (`useState`, `useRef`, `useEffect`) — no Redux/Zustand, because the app genuinely doesn't need it. |
| Build tool | **Vite 5** | Instant dev server + production bundling. Also serves the *dev* proxy `/api → :8081` and lets the browser import a file **outside** its root (`fs.allow`) — that powers our shared risk engine (§5). |
| Styling | **Tailwind CSS v4** | Utility-first CSS compiled at build time. The v4 Vite plugin needs zero config files — styles live in `src/styles.css` with custom keyframe animation (the orb, typing dots, breathing circle). Dark, warm palette done with a few CSS variables' worth of tokens. |
| Icons | **lucide-react** | Tree-shaken SVG icons — only the icons used ship in the bundle. |
| **On-device AI** | **@mlc-ai/web-llm** (WebLLM) | Runs Llama 3.2 *inside the browser* via **WebGPU**. This is the flagship technical choice — see §4. |
| Voice in/out | **Web Speech API** (`speechRecognition`, `speechSynthesis`) | Built into the browser. Zero cost, zero deps, zero network. |
| Backend | **Node 20 + Express 4** *(only dependency)* | The server is a safety net + LLM relay, not the product. Hand-rolled rate limiter, hand-rolled JSON file store — no database, no ORM. |
| Testing | **Node's built-in test style** scripts (`tests/*.mjs`) | Plain `node` scripts with assertions — no test framework needed for a project this size. |
| PWA | Manifest + hand-written service worker | 35-line `sw.js` caches the app shell → installs to home screen, works offline. |
| Deploy | Single Node process (static + API), `render.yaml` blueprint, multi-stage `Dockerfile` | One process = one thing to deploy anywhere. See `docs/DEPLOY.md`. |

### What's deliberately *not* here
No database, no auth system, no state-management library, no CSS framework "theme", no test runner, no backend framework beyond Express. Each absence is a feature for a learning project: **less magic, fewer moving parts, everything readable end-to-end in an afternoon.**

---

## 3. Big picture

```
┌─────────────────────────────── USER'S BROWSER ───────────────────────────────┐
│                                                                              │
│   React UI (App.tsx orchestrates everything)                                 │
│      │                                                                       │
│      ├──► 🧠 DEVICE BRAIN  — WebLLM, Llama-3.2-3B on WebGPU  (default)       │
│      │         └ memories/story/journal/reflections never leave the device   │
│      │                                                                       │
│      ├──► 🛡 RISK ENGINE — shared/risk.mjs  (runs in-browser AND on server)  │
│      │                                                                       │
│      └──► 💾 localStorage — profile, story, memories, journal, moods,        │
│                 follow-ups, settings   (nanban:* keys, user-deletable)       │
│                                                                              │
│      voice: Web Speech API (STT en-IN/ta-IN, TTS) — call mode w/ barge-in    │
└───────────────────────────────────┬──────────────────────────────────────────┘
                                     │  /api/chat  (only when device brain
                                     ▼   unavailable or cloud preset chosen)
┌──────────────────────────── NANBAN SERVER (Express :8081) ───────────────────┐
│  risk engine (same file) ─► LLM chain: user's key → env LLM_KEY →            │
│  free endpoints (12s timeout) → offline canned-but-risk-aware reply          │
│  per-user JSON files in data/ (tmp+rename atomic-ish writes)                 │
│  rate limiter 60 req/min/IP · serves web/dist in production (SPA fallback)   │
└──────────────────────────────────────────────────────────────────────────────┘
```

**Graceful degradation is the architecture.** Every feature has a fallback, and the app says so honestly ("connection hiccup") instead of pretending. The fallback chain for a chat reply:

```
on-device WebLLM ──fail──► user's cloud key (OpenAI/Groq/Gemini/…)
        ──fail──► server env key ──fail──► free keyless endpoints
        ──fail──► risk-aware offline reply (never silent, never wrong-tone)
```

---

## 4. The brain — how a Llama runs *in a browser tab*

This is the most technically interesting part, in `web/src/lib/engine.ts` (~95 lines).

- **WebGPU** is a modern browser API exposing the user's GPU to JavaScript (Chrome/Edge today).
- **WebLLM** (MLC AI) compiles open models (Llama, Phi, Mistral…) into WebGPU shaders + WebAssembly. Weights download once from a CDN and cache in the browser.
- We pin `Llama-3.2-3B-Instruct-q4f16_1-MLC` (~1.8 GB download). The `q4f16_1` suffix means **4-bit quantization** — a compression trick that shrinks weights 4× with minimal quality loss, which is *what makes browser inference feasible at all*. A 1B option (~0.8 GB) exists for weaker hardware.
- First message → model downloads with a progress bar; after that it lives in the browser cache. Conversations, memory extraction, journal reflections — **all computed on the user's GPU, never transmitted.**

The **prompt is the personality.** `web/src/lib/persona.ts` holds five carefully engineered system prompts: `PERSONA` (who Nanban is + how it talks), `MEMORY_EXTRACTOR`, `STORY_PROMPT`, `JOURNAL_REFLECTION_PROMPT`, `FOLLOWUP_PROMPT`. Learning point: *for small 3B models, prompt quality matters more than model size* — concrete constraints ("1–4 sentences, at most ONE question, never recite memory lists") are what keep it sounding human.

---

## 5. The safety engine — one file, two runtimes

`shared/risk.mjs` (~120 lines) is the **single source of truth** for crisis detection:

- **7 categories:** suicidal, self_harm, violence, substance, eating, abuse_dv, psychosis_mania
- **4 tiers:** none → watch → concern → crisis
- **Coded-language patterns** (e.g. "better off without me"), including **Tamil script + Tanglish**
- **Breadcrumb accumulation:** mild signals across recent messages add up with an 0.8 decay factor — one "tired of everything" isn't an alarm, five escalating messages are
- **Innocuous-idiom guards:** "dying of laughter" / "kill for biryani" must *not* trigger
- **MEANS_PROBE:** anti-circumvention for subtle escalation

The trick: it's a plain ES module in `shared/`, imported by **both** the Express server (`server.js`) **and** the browser (`web/src/lib/risk.ts` re-exports it; `vite.config.ts` has `fs.allow: ['..']` to permit importing outside the web root). So the user's device catches risk even fully offline, and the server independently re-checks. Client and server can never drift out of sync.

When risk ≥ concern: `CRISIS_PROTOCOL` / `CONCERN_PROTOCOL` text gets injected into the system prompt (that's *how* you steer an LLM — context, not code), the UI shows the helpline banner (Tele-MANAS 14416, KIRAN, iCall, 112, findahelpline.com), and even the pure-offline reply path routes through risk level + categories first.

**Verified by `tests/risk.test.mjs` — 25 cases** including false-positive idioms. In a mental-health app, the safety tests *are* the spec.

---

## 6. Memory — human-feeling continuity, transparently stored

All in-browser (`web/src/lib/store.ts`, `localStorage`, every key user-viewable & deletable):

1. **Fact extraction** — every 2 user turns, the brain runs `MEMORY_EXTRACTOR` over the recent transcript → up to 3 short facts.
2. **Pending review** — new facts land in a "review" tray with **Keep / Forget** buttons (sidebar badge shows "N new"). The user owns the memory, literally.
3. **Rolling story** — `STORY_PROMPT` maintains a ≤70-word third-person "story so far", updated each session. Cheaper and more coherent than stuffing 40 facts into every prompt.
4. **Archive** — `compactMemories` caps active memories at 30 and moves older ones to a lossless archive key instead of deleting.
5. **Onboarding profile** — name + "what are you carrying" — answers the *cold-start* problem (first message already feels personal).

These get woven into the system prompt (`buildSystem` / `clientContext`) as natural prose — the model is told "weave in naturally when truly relevant, never recite as a list."

---

## 7. Streaming & the headers-as-metadata trick

`POST /api/chat` with `stream:true` returns a **plain-text streamed body** (not SSE!) while metadata rides in **HTTP response headers**: `X-Nanban-Crisis`, `X-Nanban-Risk`, `X-Nanban-Offline`.

Why: response headers arrive *before* the first byte of body — so the client knows "this is a crisis reply, show the banner" before any text streams in. The parser is ~15 lines (`streamChat` in `api.ts`, using the Fetch API `response.body.getReader()`). On-device, WebLLM has its own async token generator. Both paths render the same typewriter effect.

---

## 8. Voice & call mode

`web/src/lib/speech.ts`:

- **STT:** `createRecognizer(handlers, lang)` wraps `webkitSpeechRecognition` — interim + final transcripts, auto-send on pause, `en-IN` / `ta-IN`.
- **TTS:** `speak()` picks a voice matching the language; `createStreamSpeaker()` chunks streamed text into **sentences as they arrive** and queues them to `speechSynthesis` — so the voice starts speaking after the first sentence instead of waiting for the full reply. This one trick makes it feel alive.
- **Call mode** (`CallOverlay.tsx` + ~150 lines in App.tsx): listen → transcribe → stream reply → stream-speak → auto re-listen; **barge-in**: if you start talking over it (interim transcript detected), it cancels speech instantly. No phone number, no server — pure browser APIs + the device brain.

---

## 9. Wellness tools, proactive care, personality adaptation

- **ToolsModal** (5 tabs): 4-7-8 breathing (animated circle, CSS keyframes) · 5-4-3-2-1 grounding stepper · CBT thought record → saves to journal · free-write journal with an optional one-line AI reflection (risk-checked) · mood logger + 14-day trends.
- **Proactive follow-ups:** `FOLLOWUP_PROMPT` extracts dated events ("exam on Friday") → `parseWhen()` turns natural language into a real date → on app open / after chats, due events become a *hidden* context message so Nanban asks "how did the interview go?" unprompted.
- **Personality adaptation:** `computeDirectives()` looks at message-length patterns and session heaviness, and injects directives like "mirror their short style" / "slow down, this is a heavy session" into the prompt. Small models follow explicit instructions well — adaptation via prompt, not fine-tuning.

---

## 10. The server, honestly understood

`server.js` (~370 lines) gates everything through four helper ideas worth stealing:

- **`cleanId()`** — user IDs are sanitized (`[^a-zA-Z0-9_-]` stripped) → no path traversal into `data/`.
- **Atomic-ish writes** — `write tmp file → rename` (rename is atomic on POSIX) so a crash never leaves half a JSON file.
- **Rate limiter** — a `Map<ip, {start, count}>` with a 60s window; ~15 lines, no dependency.
- **Brain chain** — `keyConfigFrom(settings)`: client key wins → `LLM_KEY` env → free endpoints (with **12s timeouts** — long timeouts once made evals hang; *always* bound external calls) → risk-aware offline reply.

In **dev**, Vite (:8080) serves the UI and proxies `/api` → :8081. In **production**, the *same* Express process serves `web/dist` + an SPA fallback (`GET *` → `index.html` unless path starts with `/api/`). One port, one process, deploy anywhere (`docs/DEPLOY.md`).

---

## 11. Testing philosophy

| Suite | What it proves |
|---|---|
| `npm test` → `tests/risk.test.mjs` | 25/25: direct crisis, coded language, breadcrumbs, Tanglish & Tamil script, false-positive idioms — **the safety spec, executable** |
| `npm run test:respond` | Response-level evals against a live brain; **honest SKIP** when no LLM is reachable instead of fake passes |

Lesson: in a safety-relevant app, your tests should *fail loudly* and *skip honestly* — never silently pass.

---

## 12. Data & privacy model (every key)

All in the browser's `localStorage`, all user-deletable in Settings/Memories panels:

```
nanban:uid · nanban:settings · nanban:voice · nanban:consent
nanban:profile · nanban:story · nanban:mem · nanban:mem_pending · nanban:mem_archive
nanban:moods · nanban:journal · nanban:followups
```

Server keeps only `data/<uid>.json` (recent rolling messages, capped at 60) to give cloud-brain users continuity — wiped via `/api/clear`. Nothing third-party. No analytics. No cookies.

---

## 13. File map (with line counts — read in this order)

```
shared/risk.mjs        122  ← safety engine. Read first. Single source of truth.
server.js              366  ← Express: routes, LLM chain, rate limit, file store
tests/risk.test.mjs     79  ← the executable safety spec
tests/respond.test.mjs 119  ← live-brain evals (honest skips)
web/
  src/App.tsx          790  ← the conductor: send(), streaming, memory, call mode
  src/main.tsx          10  ← mount + register service worker
  src/styles.css       139  ← Tailwind v4 import + hand-written keyframes
  src/lib/persona.ts    38  ← all five system prompts (the "soul" of Nanban)
  src/lib/engine.ts     95  ← WebLLM: ensureEngine, deviceChat(Stream)
  src/lib/api.ts       212  ← server client + PRESETS + settings/memory helpers
  src/lib/risk.ts        4  ← re-export bridge to shared/risk.mjs
  src/lib/speech.ts    219  ← STT/TTS, stream speaker, recognizer
  src/lib/store.ts     109  ← localStorage domain stores (mood/journal/profile/…)
  src/components/*              Orb, Sidebar, Welcome, Message, Composer,
                                CallOverlay, Modals, Onboarding, ToolsModal
  public/sw.js          35  ← app-shell cache (PWA)
Dockerfile · render.yaml · docs/DEPLOY.md · docs/RESEARCH.md · docs/ROADMAP.md
```

**Suggested reading order** for a learner: `risk.mjs` → `persona.ts` → `store.ts` → `api.ts` → `engine.ts` → `server.js` → `speech.ts` → `App.tsx` → `ToolsModal.tsx`.

---

## 14. Twelve patterns worth stealing for your own projects

1. **Local-first by default** — server as optional enhancement, not dependency.
2. **Single source of truth** shared across runtimes (one risk file, browser + Node).
3. **Graceful degradation chains** with honest user-facing language.
4. **Headers-as-metadata** for streamed responses (arrive before body).
5. **Prompt-as-config** — persona, memory, adaptation all via system prompts.
6. **Bound all external calls** (12s timeouts) — unbounded awaits hang everything.
7. **Zero-dep primitives** — rate limiter, ID sanitizer, atomic file writes in a few lines.
8. **User-owned memory** — visible, reviewable (Keep/Forget), deletable → trust.
9. **Crisis detection fully client-side** — works offline, works privacy-first, works even when everything else is broken.
10. **Honest tests** — skip explicitly instead of pretending to pass.
11. **One-process deployment** — static + API + SPA fallback from a single Express app.
12. **Anti-dark-pattern product rules in `CONTRIBUTING.md`** — the "3 laws" (safety / privacy / honesty) so forks can't quietly turn it into an engagement farm.

## 15. Exercises if you want to level up with this repo

- Add a new risk category + test case, watch client *and* server both pick it up (feels like magic; it's just a shared module).
- Swap the device model (e.g. `Phi-3.5-mini`) by adding one line to `DEVICE_MODELS`.
- Add a 6th wellness tool tab — the modal is declarative, you'll touch ~20 lines.
- Make the service worker cache the model files too (currently app-shell only).
- Write a `Dockerfile` healthcheck; deploy the container to a free host using `docs/DEPLOY.md`.
- Implement the v0.5 "associative memory graph" from `docs/ROADMAP.md` — a great data-structures exercise (SQLite + spreading activation).

---

*Built as a learning-friendly codebase on purpose: few dependencies, no magic, everything traceable in one sitting.*

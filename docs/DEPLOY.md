# Deploying Nanban

Nanban is designed so **one Node process serves everything**: the built web app **and** the API from a single port (`server.js` auto-detects `web/dist` and serves it). That makes deployment boring — in a good way.

You have four paths, roughly in order of effort:

---

## 1. Render (recommended — free tier, ~5 minutes)

Requires: this repo pushed to GitHub, and a free [render.com](https://render.com) account.

1. Push the repo to GitHub (see commands in README → "Share it").
2. On Render: **New + → Blueprint** → connect your repo.
   Render reads [`render.yaml`](../render.yaml) automatically — no settings to type.
3. Click **Apply**. Build takes ~3–5 minutes, then you get:
   `https://nanban.onrender.com` (your name may differ).

Notes on the free tier:

- The service **sleeps after ~15 min of no traffic**; first hit after sleep takes ~30–60s to wake. Fine for demos and personal use.
- No persistent disk on the free tier — server-side chat history resets on redeploy/sleep. This is actually aligned with Nanban's privacy model: **memory lives in the user's browser**, not on the server.
- The default brain runs **on the visitor's device** (WebLLM/WebGPU), so the server has zero LLM cost. To also keep server-side replies smart for non-WebGPU browsers, add env vars in the Render dashboard:
  `LLM_KEY` + `LLM_BASE_URL` + `LLM_MODEL` (any OpenAI-compatible provider: OpenAI, Groq, OpenRouter, Together…).

Health check is already wired to `/api/health`.

## 2. Railway / Fly.io / any Node host

Same recipe everywhere:

| Setting | Value |
|---|---|
| Build command | `npm install && npm --prefix web install && npm --prefix web run build` |
| Start command | `node server.js` |
| Port | platform injects `PORT` (Nanban reads it automatically) |
| Health check | `/api/health` |

## 3. Docker (any VPS, Fly.io, Google Cloud Run…)

```bash
docker build -t nanban .
docker run -p 8081:8081 nanban
# open http://localhost:8081
```

The [`Dockerfile`](../Dockerfile) is multi-stage: stage 1 builds the frontend, stage 2 is a slim runtime (~150 MB). Optional env: `-e LLM_KEY=... -e LLM_BASE_URL=... -e LLM_MODEL=...`.

## 4. Static hosting only (Cloudflare Pages, Netlify, Vercel, GitHub Pages)

Because the default brain runs **in the browser**, Nanban works with no server at all:

```bash
cd web && npm install && npm run build
# deploy the contents of web/dist to any static host
```

What you get / lose in static-only mode:

| Works | Degrades gracefully |
|---|---|
| Whole UI, on-device AI brain, voice, tools, journal, mood trends, memory — 100% of it is client-side | Server-side LLM presets for non-WebGPU browsers won't answer (chat falls back to honest offline responses; crisis protocol **still fully works** — risk detection runs entirely in the browser too) |

---

## Public-deployment checklist (please read — you're publishing a mental-health tool)

Before telling strangers about your URL:

- [x] Honest disclaimers (welcome modal, composer footer, sidebar) — built in, don't remove them
- [x] Crisis detection + helplines run **client-side** — work on every deployment mode
- [x] India-first helplines ship by default; visitors elsewhere get findahelpline.com — verify it reads right for your expected audience
- [x] Rate limiting on `/api/*` (60 req/min/IP) — built into `server.js`
- [x] No accounts, no tracking, no conversation logs leaving the user's device unless a cloud brain is explicitly chosen
- [ ] If you set `LLM_KEY`, add a line to your hosted instance's copy of the README saying which provider processes conversations
- [ ] Custom domain + HTTPS: Render/Railway/Cloudflare all handle TLS automatically

## Quick ephemeral demo (what we did here)

For an instant public URL from any machine running Nanban:

```bash
cloudflared tunnel --url http://localhost:8081
# prints https://<random-words>.trycloudflare.com — valid while the process lives
```

Great for user-testing sessions; not a permanent home (no uptime guarantee).

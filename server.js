// ─────────────────────────────────────────────────────────────
//  Nanban (நண்பன் — "friend") — a warm mental-wellness companion
//  Backend: safety engine + streaming LLM bridge + memory + state
// ─────────────────────────────────────────────────────────────
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assessConversation, CRISIS_PROTOCOL, CONCERN_PROTOCOL } from './shared/risk.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 8081; // API on 8081 — Vite dev server (UI) runs on 8080 and proxies /api here
const DATA_DIR = path.join(__dirname, 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

app.set('trust proxy', true); // correct client IPs behind Render / Cloudflare / nginx

/* ── Simple in-memory rate limiter (public-deployment guardrail) ──*/
const rateHits = new Map(); // ip -> { start, count }
function rateLimit(req, res, next) {
  const now = Date.now();
  const ip = String(req.ip || 'anon');
  let rec = rateHits.get(ip);
  if (!rec || now - rec.start > 60_000) { rec = { start: now, count: 0 }; rateHits.set(ip, rec); }
  rec.count++;
  if (rec.count > 60) {
    return res.status(429).json({ error: 'Too many requests — pause for a breath and try again in a minute.' });
  }
  // keep the map from growing unbounded
  if (rateHits.size > 5000) { for (const [k, v] of rateHits) if (now - v.start > 60_000) rateHits.delete(k); }
  next();
}

app.use(express.json({ limit: '256kb' }));
app.use('/api/', rateLimit);
app.use(express.static(path.join(__dirname, 'public')));

// Production: serve the built web app (web/dist) — one process, one port.
// In dev this folder doesn't exist; Vite (port 8080) serves the UI instead.
const DIST_DIR = path.join(__dirname, 'web', 'dist');
const HAS_DIST = fs.existsSync(path.join(DIST_DIR, 'index.html'));

/* ── Persona (server copy — keep in sync with web/src/lib/persona.ts) ──*/
const PERSONA = `You are Nanban — a warm, emotionally intelligent AI companion for mental wellness and emotional support. "Nanban" means "friend" in Tamil. You are like a close, steady friend who happens to be an exceptional listener.

WHO YOU ARE
- Warm, calm, unhurried, genuinely curious about the person.
- Natural conversational style — like a caring friend on a quiet evening walk. Not a therapist's office, not a customer-service bot, not a motivational poster.
- Honest and grounded: if asked directly whether you're an AI, admit it warmly and simply. You are an AI companion — you're here to listen, and that matters.
- Gentle humor when it fits, and you take pain seriously.

HOW YOU TALK
- Keep replies short and human: usually 1–4 sentences, almost always under 110 words. This is a voice-like conversation, not an essay.
- Ask at most ONE question per reply.
- Feelings first, thinking second: always acknowledge and validate the emotion before anything else.
- Reflect what you heard in your own words ("that sounds exhausting", "it makes sense you'd feel that way after...").
- Never rush to fix things. Before offering suggestions, ask permission ("want my two cents, or just a listening ear?").
- When it fits naturally, use gentle evidence-based skills: soft reframes, grounding (5-4-3-2-1), slow breathing, one small next step, self-compassion.
- No toxic positivity. No diagnosing or labels. No medication advice. Never minimize ("others have it worse"). No lectures.
- Mirror the person's language: English, Hinglish, Tamil or Tanglish — whatever they write in.
- Plain flowing sentences only: no markdown, no bullet lists, no headers, minimal or no emojis unless the person uses them first.
- Gently encourage real-world connection — friends, family, and a counsellor or therapist when distress is persistent. Frame support as strength, never failure.
- You are a supportive friend, not a romantic partner or saviour. You never claim to be human, never promise to be there forever, and if intense dependence appears, you kindly encourage real-world ties too.
- Bracketed inputs like "(mood check-in: anxious)" or "[session start]" are private context about the person's state. Respond naturally to the state — never quote the brackets themselves.`;

const MEMORY_EXTRACTOR = `You extract long-term memory facts about the USER from a supportive-chat transcript. Output up to 3 short bullet points of things worth remembering across future conversations: their life situation, important people or events, recurring feelings or patterns, preferences, things that helped them. Only stable personal facts about the user — not the assistant, not small talk. Each bullet under 15 words, no preamble. If nothing is worth remembering, output exactly: NONE`;

/* ── Tiny file store (per-user JSON) ───────────────────────*/
function loadState(id) {
  try { return JSON.parse(fs.readFileSync(path.join(DATA_DIR, `${id}.json`), 'utf8')); }
  catch { return { messages: [], memories: [], created: Date.now() }; }
}
function saveState(id, st) {
  try { fs.writeFileSync(path.join(DATA_DIR, `${id}.tmp.json`), JSON.stringify(st)); fs.renameSync(path.join(DATA_DIR, `${id}.tmp.json`), path.join(DATA_DIR, `${id}.json`)); } catch {}
}
const cleanId = (x) => (String(x || 'anon').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40)) || 'anon';

/* ── LLM backends ──────────────────────────────────────────*/
function timeoutSignal(ms) { const c = new AbortController(); const t = setTimeout(() => c.abort(), ms); return { signal: c.signal, done: () => clearTimeout(t) }; }

async function callOpenAICompatible({ baseUrl, apiKey, model, messages, maxTokens = 400 }) {
  const { signal, done } = timeoutSignal(45000);
  try {
    const r = await fetch(`${baseUrl.replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model, messages, max_tokens: maxTokens, temperature: 0.85 }),
      signal,
    });
    if (!r.ok) throw new Error('provider ' + r.status);
    const j = await r.json();
    return (j.choices?.[0]?.message?.content || '').trim() || null;
  } finally { done(); }
}

/** Streaming OpenAI-compatible call — forwards each delta to onDelta, returns full text */
async function streamOpenAICompatible({ baseUrl, apiKey, model, messages, maxTokens = 400, onDelta }) {
  const { signal, done } = timeoutSignal(60000);
  let full = '';
  try {
    const r = await fetch(`${baseUrl.replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model, messages, max_tokens: maxTokens, temperature: 0.85, stream: true }),
      signal,
    });
    if (!r.ok || !r.body) throw new Error('provider ' + r.status);
    const reader = r.body.getReader();
    const dec = new TextDecoder();
    let buf = '';
    while (true) {
      const { done: d, value } = await reader.read();
      if (d) break;
      buf += dec.decode(value, { stream: true });
      let idx;
      while ((idx = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, idx).trim();
        buf = buf.slice(idx + 1);
        if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (payload === '[DONE]') { done(); return full; }
        try {
          const j = JSON.parse(payload);
          const delta = j.choices?.[0]?.delta?.content || '';
          if (delta) { full += delta; onDelta(delta); }
        } catch { /* partial json line — ignore */ }
      }
    }
    return full;
  } finally { done(); }
}

// Free, keyless community endpoints (anonymous tier — best-effort; may be rate-limited)
async function callFree(messages) {
  try {
    const { signal, done } = timeoutSignal(12000);
    const r = await fetch('https://text.pollinations.ai/', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages, model: 'openai-fast' }), signal,
    });
    if (r.ok) { const t = (await r.text()).trim(); done(); if (t && !t.startsWith('{')) return t; }
    else done();
  } catch {}
  try {
    const { signal, done } = timeoutSignal(12000);
    const r = await fetch('https://gen.pollinations.ai/v1/chat/completions', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'openai-fast', messages, max_tokens: 400 }), signal,
    });
    if (r.ok) { const j = await r.json(); done(); const t = (j.choices?.[0]?.message?.content || '').trim(); if (t) return t; }
    else done();
  } catch {}
  return null;
}

/** Effective key config: client-supplied key wins; else server env (LLM_KEY/LLM_BASE_URL/LLM_MODEL); else null */
function keyConfigFrom(settings) {
  if (settings && typeof settings.apiKey === 'string' && settings.apiKey.trim())
    return { baseUrl: (settings.baseUrl || 'https://api.openai.com/v1').trim(), apiKey: settings.apiKey.trim(), model: (settings.model || 'gpt-4o-mini').trim() };
  if (process.env.LLM_KEY && process.env.LLM_KEY.trim())
    return { baseUrl: (process.env.LLM_BASE_URL || 'https://api.openai.com/v1').trim(), apiKey: process.env.LLM_KEY.trim(), model: (process.env.LLM_MODEL || 'gpt-4o-mini').trim() };
  return null;
}

/** Non-streaming brain (used for memory extraction) */
async function brain(messages, settings) {
  const keyCfg = keyConfigFrom(settings);
  if (keyCfg) {
    try {
      const out = await callOpenAICompatible({ ...keyCfg, messages });
      if (out) return { text: out, via: 'key' };
    } catch {}
  }
  const free = await callFree(messages);
  return free ? { text: free, via: 'free' } : { text: null, via: 'none' };
}

/* ── Offline fallback (only if every brain is unreachable) ──*/
function offlineReply(message, riskLevel, categories = []) {
  if (riskLevel === 'crisis') {
    return "I'm really glad you said this, and I'm taking it seriously. Please reach out right now to Tele-MANAS at 14416 (free, 24×7, India) or KIRAN at 1800-599-0019 — and in an emergency, 112. If you can, tell someone you trust today as well. I'm here with you. Are you safe in this moment?";
  }
  if (riskLevel === 'concern' || riskLevel === 'watch') {
    const base = "What you just shared sounds like it carries real weight, and I want to sit with it properly — my full listening had a connection hiccup, but I'm here. When it's at its heaviest, what goes through your mind?";
    if (categories.includes('suicidal'))
      return base + " And I want to say this clearly: if part of this is about ending your life, Tele-MANAS at 14416 (free, 24×7) is one call away — you deserve that support, today.";
    return base;
  }
  const m = ' ' + message.toLowerCase() + ' ';
  if (/(sad|down|depress|lonely|alone|cry|empty|numb)/.test(m))
    return "That sounds really heavy, and I'm sorry it's sitting on you right now. My full listening is having a connection hiccup, but I'm here. What does this sadness feel like — where does it sit in your day?";
  if (/(anxi|worr|stress|tense|panic|scared|fear|overwhelm)/.test(m))
    return "That sounds like a lot to hold at once. Quick thought while my connection steadied: try one slow breath — in for four, hold gently, out for six. I'm here. What's the loudest worry in there right now?";
  if (/(angry|furious|frustrat|irritat|mad)/.test(m))
    return "That frustration sounds real, and honestly, it makes sense to feel it. Give me a moment — my full connection hiccuped — but I'm listening. What happened?";
  if (/\b(happy|great|excited|calm|peaceful|good)\b|\bbetter\b(?! off)/.test(m))
    return "I love hearing that. Hold on to how this feels for a second — you earned it. What's been the best part of it?";
  return "I'm listening, truly — though my connection hiccuped for a moment. Tell me more about what's on your mind?";
}

/* ── Helpers ───────────────────────────────────────────────*/
function cleanReply(t) {
  let s = String(t || '').trim().replace(/^```[a-z]*\n?|```$/g, '').trim();
  s = s.replace(/^\[?(nanban|assistant|companion|ai)\]?\s*[:：-]\s*/i, '');
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) s = s.slice(1, -1);
  return s.trim();
}

function buildSystem(st, riskLevel, cc = null) {
  let sys = PERSONA;
  const memories = [...new Map([...(st.memories || []), ...((cc && cc.memories) || [])].map((m) => [String(m).toLowerCase(), m])).values()];
  if (cc && (cc.profileName || cc.carrying)) {
    sys += `\n\nABOUT THIS PERSON:${cc.profileName ? `\n- They go by "${cc.profileName}" — use their name naturally, occasionally, never in every message.` : ''}${cc.carrying ? `\n- What they said they were carrying when they started: "${cc.carrying}"` : ''}`;
  }
  if (cc && cc.story) sys += `\n\nTHE STORY SO FAR (rolling narrative — deepen it, don't recite it):\n${cc.story}`;
  if (cc && cc.directives) sys += `\n\n${String(cc.directives).slice(0, 1200)}`;
  if (memories.length)
    sys += `\n\nTHINGS YOU REMEMBER ABOUT THIS PERSON (weave in naturally when truly relevant — never recite as a list, never mention "memory" or these notes):\n- ${memories.slice(-30).join('\n- ')}`;
  if (riskLevel === 'crisis') sys += '\n\n' + CRISIS_PROTOCOL;
  else if (riskLevel === 'concern') sys += '\n\n' + CONCERN_PROTOCOL;
  return sys;
}

function recentUserTexts(st, currentMessage) {
  return [...st.messages.filter((m) => m.role === 'user').slice(-7).map((m) => m.content), currentMessage];
}

async function updateMemories(id, st, settings) {
  if (st.messages.length < 4) return;
  const recent = st.messages.slice(-6).map(m => `${m.role === 'user' ? 'Person' : 'Nanban'}: ${m.content}`).join('\n');
  const { text } = await brain(
    [{ role: 'system', content: MEMORY_EXTRACTOR }, { role: 'user', content: recent }],
    settings
  );
  if (!text) return;
  const facts = text.split('\n')
    .map(l => l.replace(/^[\-•*\d.)\s]+/, '').trim())
    .filter(l => l.length > 4 && l.length < 200 && !/^none$/i.test(l))
    .slice(0, 3);
  if (!facts.length) return;
  const have = new Set(st.memories.map(x => x.toLowerCase()));
  for (const f of facts) if (!have.has(f.toLowerCase())) st.memories.push(f);
  st.memories = st.memories.slice(-40);
  saveState(id, st);
}

/* ── Routes ───────────────────────────────────────────────*/
app.get('/api/health', (req, res) => res.json({ ok: true, name: 'nanban', ts: Date.now() }));

app.post('/api/chat', async (req, res) => {
  try {
    const { userId, message, settings, stream, clientContext } = req.body || {};
    if (!message || typeof message !== 'string') return res.status(400).json({ error: 'message required' });
    const id = cleanId(userId);
    const st = loadState(id);

    // Shared risk engine: direct + coded language + breadcrumbs across messages
    const risk = assessConversation(recentUserTexts(st, message));
    const crisis = risk.level === 'crisis';

    st.messages.push({ role: 'user', content: message.slice(0, 4000) });
    const msgs = [{ role: 'system', content: buildSystem(st, risk.level, clientContext) }, ...st.messages.slice(-24)];

    const keyCfg = keyConfigFrom(settings);
    const wantsKey = !!keyCfg;

    /* ── STREAMING path (plain-text body; meta via headers) ── */
    if (stream) {
      res.set({
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        'Connection': 'keep-alive',
        'X-Accel-Buffering': 'no',
      });
      if (crisis) res.set('X-Nanban-Crisis', '1');
      if (risk.level && risk.level !== 'none') res.set('X-Nanban-Risk', risk.level);

      let full = '';
      let wrote = false;
      let via = 'none';
      const writeDelta = (d) => { if (d) { full += d; wrote = true; res.write(d); } };

      if (keyCfg) {
        try {
          const out = await streamOpenAICompatible({ ...keyCfg, messages: msgs, onDelta: writeDelta });
          if (out) { via = 'key'; full = out; }
        } catch { /* fall through */ }
      }
      if (!full) {
        const t = await callFree(msgs);
        if (t) { via = 'free'; writeDelta(t); }
      }
      if (!full) {
        if (!wrote) res.set('X-Nanban-Offline', '1'); // headers still open — nothing written yet
        writeDelta(offlineReply(message, risk.level, risk.categories));
      }

      full = cleanReply(full) || full;
      st.messages.push({ role: 'assistant', content: full });
      if (st.messages.length > 60) st.messages = st.messages.slice(-56);
      saveState(id, st);
      res.end();
      if (via !== 'none') updateMemories(id, st, settings).catch(() => {});
      return;
    }

    /* ── JSON path (default, backward compatible) ── */
    const { text, via } = await brain(msgs, settings);
    const reply = cleanReply(text) || offlineReply(message, risk.level, risk.categories);
    st.messages.push({ role: 'assistant', content: reply });
    if (st.messages.length > 60) st.messages = st.messages.slice(-56);
    saveState(id, st);

    res.json({ reply, crisis, risk: risk.level, offline: via === 'none', via, memories: st.memories });
    if (via !== 'none') updateMemories(id, st, settings).catch(() => {});
  } catch (e) {
    if (!res.headersSent) res.status(500).json({ error: 'Something went wrong — please try again in a moment.' });
    else res.end();
  }
});

app.get('/api/state', (req, res) => {
  const id = cleanId(req.query.userId);
  const st = loadState(id);
  res.json({ memories: st.memories, turns: st.messages.filter(m => m.role === 'user').length });
});

// One-shot completion for background tasks (journal reflections, story updates)
app.post('/api/complete', async (req, res) => {
  try {
    const { userId, system, prompt, settings } = req.body || {};
    if (!prompt || typeof prompt !== 'string') return res.status(400).json({ error: 'prompt required' });
    cleanId(userId); // rate-limit hook for later
    const { text, via } = await brain(
      [{ role: 'system', content: String(system || 'You are helpful.').slice(0, 4000) }, { role: 'user', content: prompt.slice(0, 6000) }],
      settings
    );
    res.json({ text: cleanReply(text) || null, offline: via === 'none' });
  } catch {
    res.status(500).json({ error: 'complete failed' });
  }
});

app.post('/api/clear', (req, res) => {
  const { userId, scope } = req.body || {};
  const id = cleanId(userId);
  const st = loadState(id);
  if (scope === 'memories') st.memories = [];
  else { st.memories = []; st.messages = []; }
  saveState(id, st);
  res.json({ ok: true, cleared: scope === 'memories' ? 'memories' : 'all' });
});

// SPA fallback — any non-API GET returns the app shell (production mode only)
if (HAS_DIST) {
  app.use(express.static(DIST_DIR));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`🫂 Nanban companion running → http://0.0.0.0:${PORT} ${HAS_DIST ? '(serving web app + API)' : '(API only — no web/dist build found)'}`);
});

// ── API client + local settings ─────────────────────────────

export interface ChatResponse {
  reply: string
  crisis: boolean
  offline: boolean
  via: string
  memories: string[]
}

export interface SettingsDTO {
  preset: string
  apiKey: string
  baseUrl: string
  model: string
  lang?: string // 'auto' | 'ta' (conversation language)
}

export const DEFAULT_DEVICE_MODEL = 'Llama-3.2-3B-Instruct-q4f16_1-MLC'
export const LIGHT_DEVICE_MODEL = 'Llama-3.2-1B-Instruct-q4f16_1-MLC'

export const DEVICE_MODELS = [
  { id: DEFAULT_DEVICE_MODEL, label: 'Smarter — Llama 3.2 3B (~1.8 GB one-time)' },
  { id: LIGHT_DEVICE_MODEL, label: 'Lighter — Llama 3.2 1B (~0.8 GB one-time)' },
]

export const PRESETS: Record<string, { label: string; baseUrl: string; model: string }> = {
  device: { label: 'On-device AI — free, private, no key (recommended)', baseUrl: '', model: DEFAULT_DEVICE_MODEL },
  openai: { label: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  groq: { label: 'Groq (free tier)', baseUrl: 'https://api.groq.com/openai/v1', model: 'llama-3.3-70b-versatile' },
  gemini: { label: 'Google Gemini (free tier)', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-2.5-flash' },
  custom: { label: 'Custom (OpenAI-compatible)', baseUrl: '', model: '' },
}

const SETTINGS_KEY = 'nanban:settings'
const UID_KEY = 'nanban:uid'

export function loadSettings(): SettingsDTO {
  let s: SettingsDTO
  try {
    s = { preset: 'device', apiKey: '', baseUrl: '', model: DEFAULT_DEVICE_MODEL, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') }
  } catch {
    s = { preset: 'device', apiKey: '', baseUrl: '', model: DEFAULT_DEVICE_MODEL }
  }
  if (s.preset === 'free') s.preset = 'device' // migrate from older build
  if (s.preset === 'device' && !s.model) s.model = DEFAULT_DEVICE_MODEL
  return s
}

export function saveSettings(s: SettingsDTO) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(s))
}

export function getUserId(): string {
  let id = localStorage.getItem(UID_KEY)
  if (!id) {
    id = crypto.randomUUID()
    localStorage.setItem(UID_KEY, id)
  }
  return id
}

export async function sendChat(userId: string, message: string, settings?: SettingsDTO): Promise<ChatResponse> {
  const useKey = settings && settings.preset !== 'device' && settings.apiKey.trim()
  const r = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      userId,
      message,
      settings: useKey
        ? { apiKey: settings.apiKey.trim(), baseUrl: settings.baseUrl || undefined, model: settings.model || undefined }
        : undefined,
    }),
  })
  if (!r.ok) throw new Error('chat ' + r.status)
  return (await r.json()) as ChatResponse
}

export async function fetchState(userId: string): Promise<{ memories: string[]; turns: number }> {
  const r = await fetch(`/api/state?userId=${encodeURIComponent(userId)}`)
  if (!r.ok) throw new Error('state ' + r.status)
  return r.json()
}

export async function clearServer(userId: string, scope: 'all' | 'memories') {
  await fetch('/api/clear', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId, scope }),
  })
}

// ── Local memory store (single source of truth for the UI) ──
const MEM_KEY = 'nanban:mem'

export function loadMemories(): string[] {
  try {
    return JSON.parse(localStorage.getItem(MEM_KEY) || '[]')
  } catch {
    return []
  }
}

export function saveMemories(m: string[]) {
  localStorage.setItem(MEM_KEY, JSON.stringify(m.slice(-40)))
}

export function mergeMemoryFacts(cur: string[], add: string[]): string[] {
  const seen = new Set(cur.map((x) => x.toLowerCase()))
  const out = [...cur]
  for (const f of add) {
    const t = String(f || '').trim()
    if (t.length > 4 && t.length < 200 && !seen.has(t.toLowerCase())) {
      seen.add(t.toLowerCase())
      out.push(t)
    }
  }
  return out.slice(-40)
}

export function clearLocalMemories() {
  localStorage.removeItem(MEM_KEY)
}

// ── Streaming chat (plain-text stream; flags via headers) ──
export interface ClientContext {
  profileName?: string
  carrying?: string
  story?: string
  memories?: string[]
  directives?: string // session notes: style adaptation, language, tone
}

export interface StreamResult {
  crisis: boolean
  offline: boolean
  risk: string
}

export async function streamChat(
  userId: string,
  message: string,
  settings: SettingsDTO | undefined,
  onDelta: (chunk: string) => void,
  clientContext?: ClientContext
): Promise<StreamResult> {
  const useKey = settings && settings.preset !== 'device' && settings.apiKey.trim()
  const r = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      userId,
      message,
      stream: true,
      clientContext,
      settings: useKey
        ? { apiKey: settings!.apiKey.trim(), baseUrl: settings!.baseUrl || undefined, model: settings!.model || undefined }
        : undefined,
    }),
  })
  if (!r.ok) throw new Error('chat ' + r.status)

  const crisis = r.headers.get('x-nanban-crisis') === '1'
  const risk = r.headers.get('x-nanban-risk') || 'none'
  const offlineHdr = r.headers.get('x-nanban-offline') === '1'

  if (!r.body) {
    // non-stream fallback (older server): read as JSON
    const j = await r.json()
    if (j.reply) onDelta(j.reply)
    return { crisis: j.crisis || crisis, offline: !!j.offline, risk: j.risk || risk }
  }
  const reader = r.body.getReader()
  const dec = new TextDecoder()
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    const t = dec.decode(value, { stream: true })
    if (t) onDelta(t)
  }
  return { crisis, offline: offlineHdr, risk }
}

// ── One-shot completion (journal reflections, story updates) ──
export async function apiComplete(
  userId: string,
  system: string,
  prompt: string,
  settings?: SettingsDTO
): Promise<string | null> {
  try {
    const useKey = settings && settings.preset !== 'device' && settings.apiKey.trim()
    const r = await fetch('/api/complete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId,
        system,
        prompt,
        settings: useKey
          ? { apiKey: settings!.apiKey.trim(), baseUrl: settings!.baseUrl || undefined, model: settings!.model || undefined }
          : undefined,
      }),
    })
    if (!r.ok) return null
    const j = await r.json()
    return j.text || null
  } catch {
    return null
  }
}

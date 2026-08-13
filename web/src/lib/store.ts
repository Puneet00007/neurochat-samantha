// ── Local stores (all on-device, all deletable by the user) ──────────────
// moods · journal · profile · story · pending memories

export interface MoodEntry { ts: number; mood: string }
export interface JournalEntry { id: string; ts: number; kind: 'free' | 'thought'; text: string; reflection?: string }
export interface Profile { name: string; carrying: string; seen: boolean }

const K = { moods: 'nanban:moods', journal: 'nanban:journal', profile: 'nanban:profile', story: 'nanban:story', pending: 'nanban:mem_pending' }

function read<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(key) || '') as T } catch { return fallback }
}
function write(key: string, v: unknown) { try { localStorage.setItem(key, JSON.stringify(v)) } catch {} }

/* moods */
export const loadMoods = (): MoodEntry[] => read(K.moods, [])
export function logMood(mood: string) { const m = loadMoods(); m.push({ ts: Date.now(), mood }); write(K.moods, m.slice(-400)) }

/* journal */
export const loadJournal = (): JournalEntry[] => read(K.journal, [])
export function saveJournal(e: JournalEntry) { const j = loadJournal(); j.unshift(e); write(K.journal, j.slice(-200)) }
export function updateJournal(id: string, patch: Partial<JournalEntry>) {
  write(K.journal, loadJournal().map((e) => (e.id === id ? { ...e, ...patch } : e)))
}
export function deleteJournal(id: string) { write(K.journal, loadJournal().filter((e) => e.id !== id)) }

/* profile */
export const loadProfile = (): Profile => read(K.profile, { name: '', carrying: '', seen: false })
export function saveProfile(p: Profile) { write(K.profile, p) }

/* story ("the story so far" — rolling narrative summary) */
export const loadStory = (): string => read(K.story, '')
export const saveStory = (s: string) => write(K.story, s)

/* pending memories (awaiting user review) */
export const loadPending = (): string[] => read(K.pending, [])
export function addPending(facts: string[], saved: string[]): string[] {
  const have = new Set([...saved, ...loadPending()].map((x) => x.toLowerCase()))
  const p = [...loadPending()]
  for (const f of facts) {
    const t = f.trim()
    if (t.length > 4 && !have.has(t.toLowerCase())) {
      have.add(t.toLowerCase())
      p.push(t)
    }
  }
  const trimmed = p.slice(-30)
  write(K.pending, trimmed)
  return trimmed
}
export function setPending(p: string[]) { write(K.pending, p.slice(-30)) }

/* ── proactive follow-ups (date-aware check-ins) ── */
export interface Followup { id: string; topic: string; date: string; asked: boolean }
const FK = 'nanban:followups'
export const loadFollowups = (): Followup[] => read(FK, [])
export function addFollowup(f: Omit<Followup, 'id' | 'asked'>) {
  const list = loadFollowups()
  if (list.some((x) => !x.asked && x.topic.toLowerCase() === f.topic.toLowerCase())) return loadFollowups()
  list.push({ ...f, id: crypto.randomUUID(), asked: false })
  write(FK, list.slice(-20))
  return loadFollowups()
}
export function markFollowupAsked(id: string) {
  write(FK, loadFollowups().map((f) => (f.id === id ? { ...f, asked: true } : f)))
}

/* date helpers */
export function ymd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export function addDays(d: Date, n: number): Date {
  const x = new Date(d)
  x.setDate(x.getDate() + n)
  return x
}
/** parse extractor date hints → ISO date or null (LLM is told today's date, so ISO is primary) */
export function parseWhen(when: string, base = new Date()): string | null {
  const t = when.trim().toLowerCase()
  const iso = t.match(/(\d{4}-\d{2}-\d{2})/)
  if (iso) return iso[1]
  if (/tomorrow/.test(t)) return ymd(addDays(base, 1))
  const rel = t.match(/in (\d+) days?/)
  if (rel) return ymd(addDays(base, +rel[1]))
  const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
  const di = days.findIndex((d) => t.includes(d))
  if (di >= 0) {
    let delta = (di - base.getDay() + 7) % 7 || 7
    if (/next/.test(t)) delta += 7
    return ymd(addDays(base, delta))
  }
  if (/this weekend/.test(t)) {
    const delta = (6 - base.getDay() + 7) % 7 || 7
    return ymd(addDays(base, delta))
  }
  if (/next week|in a week/.test(t)) return ymd(addDays(base, 7))
  return null
}

/* ── memory archive (fading memory + lossless archive) ── */
const ARCHIVE_KEY = 'nanban:mem_archive'
export const loadArchive = (): string[] => read(ARCHIVE_KEY, [])
/** keep newest `cap` memories current; overflow → lossless archive */
export function compactMemories(current: string[], cap = 30): string[] {
  if (current.length <= cap) return current
  const overflow = current.slice(0, current.length - cap)
  write(ARCHIVE_KEY, [...loadArchive(), ...overflow])
  return current.slice(-cap)
}

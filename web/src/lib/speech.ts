// ── Voice: speech synthesis (out) + speech recognition (in) ──
// Browser-native engines. Streaming speaker for call mode. Chrome/Edge best.

let cachedVoices: SpeechSynthesisVoice[] = []

function refreshVoices() {
  try {
    cachedVoices = window.speechSynthesis.getVoices() || []
  } catch {
    cachedVoices = []
  }
}

export const ttsSupported = 'speechSynthesis' in window

if (ttsSupported) {
  refreshVoices()
  window.speechSynthesis.onvoiceschanged = refreshVoices
}

function pickVoice(lang: string): SpeechSynthesisVoice | null {
  if (!cachedVoices.length) refreshVoices()
  const v = cachedVoices
  const base = lang.split('-')[0]
  return (
    v.find((x) => x.lang === lang && /female|zira|heera|neerja|swara/i.test(x.name)) ||
    v.find((x) => x.lang === lang) ||
    v.find((x) => x.lang?.startsWith(base)) ||
    v.find((x) => /Google US English/i.test(x.name)) ||
    v.find((x) => x.lang?.startsWith('en')) ||
    null
  )
}

// Strip markdown-ish + emoji so the voice reads naturally, like a person
function cleanForSpeech(text: string): string {
  return text
    .replace(/\*[^*]*\*/g, ' ')
    .replace(/https?:\S+/g, ' ')
    .replace(/[-•→▸►◦]+\s*/g, ' ')
    .replace(/[←-⯿️️]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function speak(
  text: string,
  opts: { onStart?: () => void; onEnd?: () => void; lang?: string } = {}
): void {
  if (!ttsSupported) return
  const cleaned = cleanForSpeech(text)
  if (!cleaned) return
  try {
    window.speechSynthesis.cancel()
    const lang = opts.lang || 'en-IN'
    const u = new SpeechSynthesisUtterance(cleaned)
    const voice = pickVoice(lang)
    if (voice) {
      u.voice = voice
      u.lang = voice.lang
    } else {
      u.lang = lang
    }
    u.rate = 1.0
    u.pitch = 1.05
    u.onstart = () => opts.onStart?.()
    u.onend = () => opts.onEnd?.()
    u.onerror = () => opts.onEnd?.()
    window.speechSynthesis.speak(u)
  } catch {
    opts.onEnd?.()
  }
}

export function stopSpeak() {
  try {
    window.speechSynthesis?.cancel()
  } catch {
    /* noop */
  }
}

/* ── Streaming speaker (call mode): speaks complete sentences as they
      stream in, instead of waiting for the whole reply ── */
export function createStreamSpeaker(opts: {
  lang: string
  onStart?: () => void
  onAllDone?: () => void
}) {
  let buf = ''
  let active = 0
  let ended = false
  let started = false
  let cancelled = false

  function utter(t: string) {
    const cleaned = cleanForSpeech(t)
    if (!cleaned || cancelled || !ttsSupported) return
    active++
    const u = new SpeechSynthesisUtterance(cleaned)
    const voice = pickVoice(opts.lang)
    u.lang = voice?.lang || opts.lang
    if (voice) u.voice = voice
    u.rate = 1.02
    u.pitch = 1.05
    u.onstart = () => {
      started = true
      opts.onStart?.()
    }
    const fin = () => {
      active--
      if (ended && active <= 0 && started) opts.onAllDone?.()
    }
    u.onend = fin
    u.onerror = fin
    window.speechSynthesis.speak(u)
  }

  function drain() {
    // speak complete sentences
    const re = /[^.!?…\n]+[.!?…]+\s*/g
    let m: RegExpExecArray | null
    let last = 0
    while ((m = re.exec(buf))) {
      utter(m[0])
      last = re.lastIndex
    }
    buf = buf.slice(last)
    // and complete newline segments
    let nl: number
    while ((nl = buf.indexOf('\n')) >= 0) {
      const seg = buf.slice(0, nl).trim()
      buf = buf.slice(nl + 1)
      if (seg) utter(seg)
    }
  }

  return {
    push(delta: string) {
      if (cancelled) return
      buf += delta
      drain()
    },
    end() {
      if (cancelled) return
      const rest = buf.trim()
      buf = ''
      if (rest) utter(rest)
      ended = true
      if (!started) opts.onAllDone?.()
      else if (active <= 0) opts.onAllDone?.()
    },
    cancel() {
      cancelled = true
      buf = ''
      active = 0
      ended = true
      stopSpeak()
    },
  }
}

// ── Speech-to-text ───────────────────────────────────────────

export interface RecognizerHandlers {
  onInterim: (text: string) => void
  onFinal: (text: string) => void
  onState: (listening: boolean) => void
}

export interface Recognizer {
  supported: boolean
  start: () => void
  stop: () => void
}

export function createRecognizer(handlers: RecognizerHandlers, lang = 'en-IN'): Recognizer {
  const SR: any = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
  if (!SR) return { supported: false, start: () => {}, stop: () => {} }

  const rec = new SR()
  rec.lang = lang
  rec.interimResults = true
  rec.continuous = false
  rec.maxAlternatives = 1

  rec.onresult = (e: any) => {
    let fin = ''
    let inter = ''
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i]
      if (r.isFinal) fin += r[0].transcript
      else inter += r[0].transcript
    }
    if (inter) handlers.onInterim(inter)
    if (fin) handlers.onFinal(fin)
  }
  rec.onstart = () => handlers.onState(true)
  rec.onend = () => handlers.onState(false)
  rec.onerror = () => handlers.onState(false)

  return {
    supported: true,
    start: () => {
      try {
        rec.start()
      } catch {
        /* already started */
      }
    },
    stop: () => {
      try {
        rec.stop()
      } catch {
        /* noop */
      }
    },
  }
}

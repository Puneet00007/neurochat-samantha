import { useEffect, useRef, useState } from 'react'
import { Menu, Settings as SettingsIcon, Volume2, VolumeX } from 'lucide-react'
import Orb from './components/Orb'
import Sidebar, { type SidebarAction } from './components/Sidebar'
import Welcome from './components/Welcome'
import { AssistantRow, TypingRow, UserRow, type Msg } from './components/Message'
import Composer from './components/Composer'
import CallOverlay from './components/CallOverlay'
import { ConsentModal, MemoriesModal, ResourcesModal, SettingsModal } from './components/Modals'
import OnboardingModal from './components/OnboardingModal'
import ToolsModal from './components/ToolsModal'
import {
  apiComplete,
  clearServer,
  fetchState,
  getUserId,
  loadMemories,
  loadSettings,
  mergeMemoryFacts,
  saveMemories,
  saveSettings,
  streamChat,
  type ClientContext,
  type SettingsDTO,
} from './lib/api'
import { deviceChat, deviceChatStream, ensureEngine, hasWebGPU } from './lib/engine'
import {
  FOLLOWUP_PROMPT,
  JOURNAL_REFLECTION_PROMPT,
  MEMORY_EXTRACTOR,
  PERSONA,
  STORY_PROMPT,
} from './lib/persona'
import { assessConversation, CONCERN_PROTOCOL, CRISIS_PROTOCOL } from './lib/risk'
import {
  addFollowup,
  addPending,
  compactMemories,
  loadFollowups,
  loadPending,
  loadProfile,
  loadStory,
  logMood,
  markFollowupAsked,
  parseWhen,
  saveProfile,
  saveStory,
  setPending,
  ymd,
  type JournalEntry,
} from './lib/store'
import { createRecognizer, createStreamSpeaker, speak, stopSpeak, type Recognizer } from './lib/speech'

const VOICE_KEY = 'nanban:voice'
const CONSENT_KEY = 'nanban:consent'

type ModalKind = null | 'settings' | 'memories' | 'resources' | 'tools'

const OFFLINE_DEVICE_MSG =
  "My mind needs a moment — the on-device brain couldn't start in this browser (Chrome or Edge works best). I'm still here with you in a limited way. Tell me — what's on your mind? (Tip: Settings ⚙️ → add a free Groq or Gemini key for the full experience.)"

const CANNED_REFLECTIONS = [
  'Thank you for trusting this page with that.',
  'Writing it down already loosened its grip a little.',
  'That took honesty. Be a little gentler with yourself today.',
  'Whatever this weighs — it can be carried one small piece at a time.',
]

function cleanClientReply(t: string): string {
  let s = String(t || '')
    .trim()
    .replace(/^```[a-z]*\n?|```$/g, '')
    .trim()
  s = s.replace(/^\[?(nanban|assistant|companion|ai)\]?\s*[:：-]\s*/i, '')
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'")))
    s = s.slice(1, -1)
  return s.trim()
}

export default function App() {
  const userId = useRef(getUserId()).current

  const [messages, setMessages] = useState<Msg[]>([])
  const [sending, setSending] = useState(false)
  const [streamId, setStreamId] = useState<number | null>(null)
  const [crisis, setCrisis] = useState(false)
  const [memories, setMemories] = useState<string[]>(() => compactMemories(loadMemories()))
  const [pending, setPendingState] = useState<string[]>(() => loadPending())
  const [profile, setProfile] = useState(loadProfile())
  const [settings, setSettings] = useState(loadSettings())
  const [voiceOn, setVoiceOn] = useState(localStorage.getItem(VOICE_KEY) !== 'off')
  const [consent, setConsent] = useState(!!localStorage.getItem(CONSENT_KEY))
  const [modal, setModal] = useState<ModalKind>(null)
  const [sideOpen, setSideOpen] = useState(false)
  const [speakingNow, setSpeakingNow] = useState(false)
  const [listeningNow, setListeningNow] = useState(false)
  const [gpuOk] = useState(hasWebGPU())
  const [loadingInfo, setLoadingInfo] = useState({ active: false, text: '', progress: 0 })
  const [toast, setToast] = useState(false)
  const [reflecting, setReflecting] = useState(false)

  // ── call mode ──
  const [callActive, setCallActive] = useState(false)
  const [callPair, setCallPair] = useState({ user: '', assistant: '' })
  const [callInterim, setCallInterim] = useState('')

  const idRef = useRef(0)
  const sendingRef = useRef(false)
  const voiceOnRef = useRef(voiceOn)
  voiceOnRef.current = voiceOn
  const settingsRef = useRef(settings)
  settingsRef.current = settings
  const messagesRef = useRef<Msg[]>([])
  messagesRef.current = messages
  const callActiveRef = useRef(false)
  const speakingRef = useRef(false)
  const callRecRef = useRef<{ rec: Recognizer; lang: string } | null>(null)
  const speakerRef = useRef<ReturnType<typeof createStreamSpeaker> | null>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const toastTimer = useRef<number>()
  const deviceReady = useRef(false)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, sending, loadingInfo.active])

  // proactive "how did it go?" once the person is onboarded
  useEffect(() => {
    if (!consent || !profile.seen) return
    const t = setTimeout(() => checkDueFollowups(), 1500)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [consent, profile.seen])

  const voiceLang = () => (settingsRef.current.lang === 'ta' ? 'ta-IN' : 'en-IN')

  /* ── message helpers ── */
  function pushMsg(role: Msg['role'], text: string, offline?: boolean): number {
    const id = ++idRef.current
    setMessages((m) => [...m, { id, role, text, offline }])
    return id
  }
  function appendMsg(id: number, chunk: string) {
    setMessages((ms) => ms.map((m) => (m.id === id ? { ...m, text: m.text + chunk } : m)))
  }
  function finalizeMsg(id: number, text: string, offline?: boolean) {
    setMessages((ms) => ms.map((m) => (m.id === id ? { ...m, text, offline } : m)))
  }

  /* ── memory v2: new facts start PENDING; the user keeps or forgets ── */
  function offerMemories(facts: string[]) {
    setPendingState(addPending(facts, loadMemories()))
  }
  function keepMemory(i: number) {
    const p = loadPending()
    const item = p[i]
    const next = p.filter((_, x) => x !== i)
    setPending(next)
    setPendingState(next)
    if (item) {
      const merged = compactMemories(mergeMemoryFacts(loadMemories(), [item]))
      saveMemories(merged)
      setMemories(merged)
    }
  }
  function dismissMemory(i: number) {
    const next = loadPending().filter((_, x) => x !== i)
    setPending(next)
    setPendingState(next)
  }

  function fireToast() {
    setToast(true)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(false), 6000)
  }

  function speakMsg(text: string) {
    speak(text, {
      lang: voiceLang(),
      onStart: () => {
        speakingRef.current = true
        setSpeakingNow(true)
      },
      onEnd: () => {
        speakingRef.current = false
        setSpeakingNow(false)
      },
    })
  }

  /** one LLM completion via whichever brain is available */
  async function complete(system: string, prompt: string): Promise<string | null> {
    if (deviceReady.current) {
      const t = await deviceChat([{ role: 'system', content: system }, { role: 'user', content: prompt }])
      if (t) return cleanClientReply(t)
    }
    const t = await apiComplete(userId, system, prompt, settingsRef.current)
    return t ? cleanClientReply(t) : null
  }

  /* background: facts (→ review) + story + date-bound follow-ups */
  function maybeSummarize(history: { role: string; content: string }[]) {
    const userTurns = history.filter((h) => h.role === 'user').length
    if (userTurns < 2 || userTurns % 2 !== 0) return
    const transcript = history
      .slice(-6)
      .map((h) => `${h.role === 'user' ? 'Person' : 'Nanban'}: ${h.content}`)
      .join('\n')
    ;(async () => {
      // facts
      const facts = await complete(MEMORY_EXTRACTOR, transcript)
      if (facts && !/^none$/i.test(facts.trim())) {
        const list = facts
          .split('\n')
          .map((l) => l.replace(/^[\-•*\d.)\s]+/, '').trim())
          .filter((l) => l.length > 4 && l.length < 200 && !/^none$/i.test(l))
          .slice(0, 3)
        if (list.length) {
          const before = loadPending().length
          offerMemories(list)
          if (loadPending().length > before) fireToast()
        }
      }
      // story
      const oldStory = loadStory()
      const story = await complete(
        STORY_PROMPT,
        `CURRENT STORY:\n${oldStory || '(empty — start the story)'}\n\nNEW EXCERPT:\n${transcript}`
      )
      if (story && story.length > 20 && story.length < 700) saveStory(story)
      // follow-ups (proactive care)
      const fu = await complete(FOLLOWUP_PROMPT, `TODAY: ${ymd(new Date())}\n\n${transcript}`)
      if (fu && !/^none$/i.test(fu.trim())) {
        for (const line of fu.split('\n')) {
          const m = line.match(/^FOLLOWUP:\s*(.+?)\s*\|\s*(.+)$/i)
          if (!m) continue
          const date = parseWhen(m[2])
          const topic = m[1].trim().slice(0, 120)
          if (date && topic) addFollowup({ topic, date })
        }
      }
    })().catch(() => {})
  }

  function checkDueFollowups() {
    if (sendingRef.current || callActiveRef.current) return
    const today = ymd(new Date())
    const due = loadFollowups().find((f) => !f.asked && f.date <= today)
    if (!due) return
    markFollowupAsked(due.id)
    send(
      `[proactive follow-up] Earlier, the person mentioned "${due.topic}" around this date. In 1–2 short, warm sentences, ask how it went — genuinely caring, no guilt about gaps, never quote these brackets.`,
      { hidden: true }
    )
  }

  /* style + language adaptation (session-aware) */
  function computeDirectives(): string {
    const userMsgs = messagesRef.current
      .filter((m) => m.role === 'user' && !m.text.startsWith('(') && !m.text.startsWith('['))
      .slice(-8)
    const parts: string[] = []
    if (userMsgs.length) {
      const avg = userMsgs.reduce((s, m) => s + m.text.split(/\s+/).length, 0) / userMsgs.length
      if (avg >= 35)
        parts.push('They write long and detailed — you may go slightly deeper (still ≤ ~120 words) and reflect more richly.')
      else if (avg <= 8)
        parts.push('They write very short messages — keep yours extra short and gentle (1–2 sentences), mirror their economy.')
      const heavyRecent = userMsgs.slice(-6).filter((t) => assessConversation([t.text]).level !== 'none').length
      if (heavyRecent >= 2)
        parts.push('They seem emotionally loaded right now — slow the pace, tiny steps, lots of space.')
    }
    if (settingsRef.current.lang === 'ta')
      parts.push('LANGUAGE: they prefer Tamil — reply in Tamil script by default; Tanglish only if they write it first.')
    return parts.length ? 'SESSION NOTES:\n- ' + parts.join('\n- ') : ''
  }

  function buildSystemPrompt(level: string): string {
    let sys = PERSONA
    const p = profile
    if (p.name || p.carrying) {
      sys += `\n\nABOUT THIS PERSON:${p.name ? `\n- They go by "${p.name}" — use their name naturally, occasionally, never in every message.` : ''}${p.carrying ? `\n- What they said they were carrying when they started: "${p.carrying}"` : ''}`
    }
    const story = loadStory()
    if (story) sys += `\n\nTHE STORY SO FAR (rolling narrative — deepen it, don't recite it):\n${story}`
    const mem = loadMemories()
    if (mem.length)
      sys += `\n\nTHINGS YOU REMEMBER ABOUT THIS PERSON (weave in naturally when truly relevant — never recite as a list, never mention "memory" or these notes):\n- ${mem
        .slice(-30)
        .join('\n- ')}`
    const directives = computeDirectives()
    if (directives) sys += '\n\n' + directives
    if (level === 'crisis') sys += '\n\n' + CRISIS_PROTOCOL
    else if (level === 'concern') sys += '\n\n' + CONCERN_PROTOCOL
    return sys
  }

  function clientContext(): ClientContext {
    const story = loadStory()
    const directives = computeDirectives()
    return {
      profileName: profile.name || undefined,
      carrying: profile.carrying || undefined,
      story: story || undefined,
      memories: loadMemories(),
      directives: directives || undefined,
    }
  }

  /* ── call mode ── */
  function getCallRec(): Recognizer {
    const lang = voiceLang()
    if (!callRecRef.current || callRecRef.current.lang !== lang) {
      callRecRef.current = {
        lang,
        rec: createRecognizer(
          {
            onInterim: (t) => {
              setCallInterim(t)
              // barge-in: user starts talking while Nanban speaks → stop speaking
              if (speakingRef.current && callActiveRef.current && t.length > 2) {
                speakerRef.current?.cancel()
                stopSpeak()
                speakingRef.current = false
                setSpeakingNow(false)
              }
            },
            onFinal: (t) => {
              setCallInterim('')
              const txt = t.trim()
              if (txt && callActiveRef.current) send(txt, { fromCall: true })
            },
            onState: (on) => setListeningNow(on),
          },
          lang
        ),
      }
    }
    return callRecRef.current.rec
  }

  function startCall() {
    const rec = getCallRec()
    if (!rec.supported) {
      alert('Voice calls need Chrome or Edge (speech recognition). You can still type or use the mic button!')
      return
    }
    setCallActive(true)
    callActiveRef.current = true
    setCallPair({ user: '', assistant: '' })
    stopSpeak()
    rec.start()
  }

  function endCall() {
    callActiveRef.current = false
    setCallActive(false)
    callRecRef.current?.rec.stop()
    speakerRef.current?.cancel()
    stopSpeak()
    speakingRef.current = false
    setSpeakingNow(false)
    setListeningNow(false)
    setCallInterim('')
  }

  function listenAgain() {
    if (!callActiveRef.current || sendingRef.current) return
    setTimeout(() => {
      if (callActiveRef.current && !sendingRef.current && !speakingRef.current) {
        getCallRec().start()
      }
    }, 250)
  }

  /* ── the core send flow ── */
  async function send(text: string, opts: { hidden?: boolean; display?: string; fromCall?: boolean } = {}) {
    const clean = text.trim()
    if (!clean || sendingRef.current) return
    sendingRef.current = true
    setSending(true)
    stopSpeak()
    setSpeakingNow(false)
    speakingRef.current = false

    const fromCall = !!opts.fromCall
    if (fromCall) setCallPair({ user: clean, assistant: '' })

    // Shared risk engine — direct + coded + breadcrumbs across messages
    const recentUserTexts = [
      ...messagesRef.current.filter((m) => m.role === 'user').slice(-7).map((m) => m.text),
      clean,
    ]
    const risk = assessConversation(recentUserTexts)
    if (risk.level === 'crisis') setCrisis(true)

    if (!opts.hidden) pushMsg('user', opts.display ?? clean)

    const asstId = pushMsg('assistant', '')
    setStreamId(asstId)
    let full = ''
    let offline = false

    // streaming speaker for call mode — speaks sentence-by-sentence as text lands
    const speaker = fromCall
      ? createStreamSpeaker({
          lang: voiceLang(),
          onStart: () => {
            speakingRef.current = true
            setSpeakingNow(true)
          },
          onAllDone: () => {
            speakingRef.current = false
            setSpeakingNow(false)
            listenAgain()
          },
        })
      : null
    if (speaker) speakerRef.current = speaker

    const onDelta = (d: string) => {
      full += d
      appendMsg(asstId, d)
      speaker?.push(d)
    }

    try {
      const s = settingsRef.current
      const useCloud = s.preset !== 'device' && s.apiKey.trim()

      if (useCloud) {
        const meta = await streamChat(userId, clean, s, onDelta, clientContext())
        offline = meta.offline
        if (meta.crisis || meta.risk === 'crisis') setCrisis(true)
        if (risk.level !== 'watch' && risk.level !== 'crisis') {
          const history = [...messagesRef.current, { id: -1, role: 'user' as const, text: clean }]
            .slice(-24)
            .map((m) => ({ role: m.role, content: m.text }))
          maybeSummarize(history)
        }
      } else {
        setLoadingInfo({ active: true, text: 'Starting on-device brain…', progress: 0 })
        const eng = await ensureEngine(s.model, (t, p) =>
          setLoadingInfo({ active: true, text: t, progress: p })
        )
        setLoadingInfo({ active: false, text: '', progress: 0 })
        deviceReady.current = !!eng

        if (eng) {
          const history = [...messagesRef.current, { id: -1, role: 'user' as const, text: clean }]
            .slice(-24)
            .map((m) => ({ role: m.role, content: m.text }))
          await deviceChatStream(
            [{ role: 'system', content: buildSystemPrompt(risk.level) }, ...history],
            onDelta
          )
          if (full && risk.level !== 'watch' && risk.level !== 'crisis') maybeSummarize(history)
        }

        if (!full) {
          try {
            const meta = await streamChat(userId, clean, undefined, onDelta, clientContext())
            offline = meta.offline
          } catch {
            /* nothing */
          }
        }
        if (!full) {
          full = OFFLINE_DEVICE_MSG
          offline = true
          appendMsg(asstId, full)
        }
      }
    } catch {
      if (!full) {
        full = "I'm having trouble thinking clearly right now. Take one slow breath with me — and could you send that once more?"
        appendMsg(asstId, full)
      }
    }

    const finalText = cleanClientReply(full) || full
    finalizeMsg(asstId, finalText, offline)
    if (fromCall) setCallPair((p) => ({ ...p, assistant: finalText }))
    setStreamId(null)
    sendingRef.current = false
    setSending(false)

    if (speaker) {
      speaker.end()
    } else if (voiceOnRef.current && !opts.hidden) {
      speakMsg(finalText)
    }

    // proactive care: after each exchange, maybe there's something due to ask about
    setTimeout(() => checkDueFollowups(), 1200)
  }

  function setVoice(v: boolean) {
    setVoiceOn(v)
    localStorage.setItem(VOICE_KEY, v ? 'on' : 'off')
    if (!v) {
      stopSpeak()
      setSpeakingNow(false)
      speakingRef.current = false
    }
  }

  async function newChat() {
    await clearServer(userId, 'all').catch(() => {})
    saveMemories([])
    setPending([])
    saveStory('')
    stopSpeak()
    setMessages([])
    setCrisis(false)
    setMemories([])
    setPendingState([])
    setSpeakingNow(false)
    setSideOpen(false)
  }

  async function clearMemories() {
    await clearServer(userId, 'memories').catch(() => {})
    saveMemories([])
    setPending([])
    saveStory('')
    setMemories([])
    setPendingState([])
  }

  async function reflectOnEntry(e: JournalEntry): Promise<string | null> {
    setReflecting(true)
    try {
      const t = await complete(JOURNAL_REFLECTION_PROMPT, e.text.slice(0, 3000))
      if (t) return t.replace(/^["']|["']$/g, '')
      const risk = assessConversation([e.text])
      if (risk.level === 'crisis' || risk.level === 'concern')
        return 'This one reads heavy. If it ever feels like too much: Tele-MANAS 14416 (free, 24×7). You matter.'
      return CANNED_REFLECTIONS[Math.floor(Math.random() * CANNED_REFLECTIONS.length)]
    } finally {
      setReflecting(false)
    }
  }

  function onSidebarAction(a: SidebarAction) {
    setSideOpen(false)
    if (a === 'memories') {
      fetchState(userId)
        .then((st) => {
          const before = loadPending().length
          const facts = st.memories.filter((m) => !loadMemories().some((x) => x.toLowerCase() === m.toLowerCase()))
          if (facts.length) offerMemories(facts)
          if (loadPending().length <= before) setPendingState(loadPending())
        })
        .catch(() => setPendingState(loadPending()))
      setMemories(loadMemories())
    }
    setModal(a)
  }

  const lastAssistantId = [...messages].reverse().find((m) => m.role === 'assistant')?.id

  return (
    <div className="flex h-full">
      <Sidebar
        mobileOpen={sideOpen}
        onCloseMobile={() => setSideOpen(false)}
        onNewChat={newChat}
        onAction={onSidebarAction}
        pendingCount={pending.length}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Header */}
        <header className="flex h-14 shrink-0 items-center gap-3 border-b border-white/5 px-4">
          <button
            className="rounded-lg p-2 hover:bg-white/10 md:hidden"
            onClick={() => setSideOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <Orb size={26} speaking={speakingNow} listening={listeningNow && messages.length === 0} />
          <div className="leading-tight">
            <div className="text-sm font-semibold tracking-tight">Nanban</div>
            <div className="text-[11px] text-stone-500">
              {sending ? (loadingInfo.active ? 'waking up…' : streamId ? 'replying…' : 'thinking…') : 'here with you'}
            </div>
          </div>
          <div className="ml-auto flex items-center gap-1">
            <button
              onClick={() => setVoice(!voiceOn)}
              title={voiceOn ? 'Voice replies: on' : 'Voice replies: off'}
              className="rounded-lg p-2 hover:bg-white/10"
            >
              {voiceOn ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5 text-stone-500" />}
            </button>
            <button
              onClick={() => setModal('settings')}
              title="Settings"
              className="rounded-lg p-2 hover:bg-white/10"
            >
              <SettingsIcon className="h-5 w-5" />
            </button>
          </div>
        </header>

        {/* Crisis banner */}
        {crisis && (
          <div className="shrink-0 px-4 pt-3">
            <div className="mx-auto flex max-w-3xl items-start gap-2.5 rounded-xl border border-amber-300/30 bg-amber-300/10 p-3 text-[13px] leading-relaxed text-amber-100/95">
              <span className="shrink-0">🫂</span>
              <span>
                <b>You are not alone.</b> If you're in India:{' '}
                <a className="font-semibold text-amber-200 underline" href="tel:14416">
                  Tele-MANAS 14416
                </a>{' '}
                (free, 24×7) · KIRAN 1800-599-0019 · Emergency 112.{' '}
                <button className="underline" onClick={() => setModal('resources')}>
                  More support options
                </button>
              </span>
            </div>
          </div>
        )}

        {/* Chat area */}
        <main className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-6">
            {messages.length === 0 && !sending ? (
              <Welcome
                onMood={(mood) => {
                  logMood(mood.toLowerCase())
                  send(`(mood check-in: ${mood.toLowerCase()})`, {
                    display: `I'm feeling ${mood.toLowerCase()} right now`,
                  })
                }}
                onPick={(msg) => send(msg)}
              />
            ) : (
              messages.map((m) =>
                m.role === 'user' ? (
                  <UserRow key={m.id} text={m.text} />
                ) : m.text === '' && m.id === streamId ? (
                  <div key={m.id} className="flex gap-3.5">
                    <Orb size={26} speaking />
                  </div>
                ) : (
                  <AssistantRow
                    key={m.id}
                    text={m.text}
                    offline={m.offline}
                    speaking={speakingNow && m.id === lastAssistantId}
                  />
                )
              )
            )}

            {loadingInfo.active && (
              <div className="msg-in mx-auto w-full max-w-md rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                <div className="flex items-center gap-3">
                  <Orb size={28} speaking />
                  <div className="min-w-0">
                    <div className="text-sm font-medium">Waking up Nanban's on-device brain…</div>
                    <div className="truncate text-xs text-stone-500">
                      {loadingInfo.text || 'Preparing…'}
                      {loadingInfo.progress > 0 && ` · ${Math.round(loadingInfo.progress * 100)}%`}
                    </div>
                  </div>
                </div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#ff8a5c] to-[#ff5e7a] transition-all"
                    style={{ width: `${Math.max(4, loadingInfo.progress * 100)}%` }}
                  />
                </div>
                <div className="mt-2 text-[11px] text-stone-500">
                  One-time download — after this, everything runs privately on your device.
                </div>
              </div>
            )}

            {sending && !loadingInfo.active && streamId === null && <TypingRow />}
            <div ref={endRef} />
          </div>
        </main>

        {!gpuOk && settings.preset === 'device' && (
          <div className="shrink-0 px-4 pb-2">
            <div className="mx-auto max-w-3xl rounded-xl border border-sky-300/20 bg-sky-300/10 px-3 py-2 text-[12px] leading-relaxed text-sky-100/90">
              On-device AI needs Chrome or Edge (WebGPU). Replies are limited meanwhile — or{' '}
              <button className="underline" onClick={() => setModal('settings')}>
                add a free API key
              </button>{' '}
              for the full experience.
            </div>
          </div>
        )}

        <Composer
          sending={sending}
          onSend={(t) => send(t)}
          onListening={setListeningNow}
          onCall={startCall}
          lang={voiceLang()}
        />
      </div>

      {/* memory toast */}
      {toast && pending.length > 0 && (
        <button
          onClick={() => {
            setToast(false)
            setModal('memories')
          }}
          className="msg-in fixed bottom-24 right-4 z-40 rounded-2xl border border-orange-300/30 bg-[#241c16] px-4 py-3 text-left text-sm shadow-2xl hover:bg-[#2a211a]"
        >
          🧠 Nanban noticed {pending.length === 1 ? 'something' : `${pending.length} things`} worth remembering —{' '}
          <span className="text-orange-300 underline">review</span>
        </button>
      )}

      {/* voice call overlay */}
      {callActive && (
        <CallOverlay
          listening={listeningNow}
          speaking={speakingNow}
          thinking={sending && !speakingNow}
          userText={callPair.user}
          assistantText={callPair.assistant}
          interim={callInterim}
          onEnd={endCall}
        />
      )}

      {/* Modals */}
      {!consent && (
        <ConsentModal
          onBegin={() => {
            localStorage.setItem(CONSENT_KEY, '1')
            setConsent(true)
          }}
        />
      )}
      {consent && !profile.seen && (
        <OnboardingModal
          onDone={(p) => {
            const np = { ...p, seen: true }
            saveProfile(np)
            setProfile(np)
          }}
        />
      )}
      {modal === 'settings' && (
        <SettingsModal
          initial={settings}
          voiceOn={voiceOn}
          onClose={() => setModal(null)}
          onSave={(s: SettingsDTO) => {
            setSettings(s)
            saveSettings(s)
            callRecRef.current = null // recreate recognizer if language changed
          }}
          onVoice={setVoice}
          onReset={newChat}
        />
      )}
      {modal === 'memories' && (
        <MemoriesModal
          saved={memories}
          pending={pending}
          onKeep={keepMemory}
          onDismiss={dismissMemory}
          onClear={clearMemories}
          onClose={() => setModal(null)}
        />
      )}
      {modal === 'resources' && <ResourcesModal onClose={() => setModal(null)} />}
      {modal === 'tools' && (
        <ToolsModal
          onClose={() => setModal(null)}
          onReflect={reflectOnEntry}
          reflecting={reflecting}
          onCrisis={() => setCrisis(true)}
        />
      )}
    </div>
  )
}

import { useEffect, useMemo, useState } from 'react'
import { Sparkles, Trash2 } from 'lucide-react'
import { ModalShell } from './Modals'
import {
  deleteJournal,
  loadJournal,
  loadMoods,
  saveJournal,
  updateJournal,
  type JournalEntry,
} from '../lib/store'
import { JOURNAL_REFLECTION_PROMPT } from '../lib/persona'
import { assessConversation } from '../lib/risk'

const TABS = [
  { id: 'breathe', label: '🌬 Breathe' },
  { id: 'ground', label: '🌱 Ground' },
  { id: 'thought', label: '🧩 Thought record' },
  { id: 'journal', label: '📓 Journal' },
  { id: 'mood', label: '📊 Mood' },
] as const

type TabId = (typeof TABS)[number]['id']

const inputCls =
  'w-full rounded-xl border border-white/10 bg-[#171310] px-3 py-2 text-sm placeholder:text-stone-600'

/* ── breathing (4-7-8) ── */
const PHASES = [
  { t: 'Breathe in…', d: 4000, scale: 1.35 },
  { t: 'Hold…', d: 7000, scale: 1.35 },
  { t: 'Let go…', d: 8000, scale: 1.0 },
]
function BreatheTab() {
  const [i, setI] = useState(0)
  const phase = PHASES[i]
  useEffect(() => {
    const t = setTimeout(() => setI((v) => (v + 1) % PHASES.length), phase.d)
    return () => clearTimeout(t)
  }, [i, phase.d])
  return (
    <div className="flex flex-col items-center gap-5 py-4">
      <div className="flex h-44 items-center justify-center">
        <div
          className="breath-circle h-32 w-32"
          style={{ transform: `scale(${phase.scale})`, transitionDuration: phase.d + 'ms' }}
        />
      </div>
      <div className="text-center">
        <div className="font-medium">{phase.t}</div>
        <div className="mt-1 text-xs text-stone-500">in 4 · hold 7 · out 8 — a few rounds is plenty</div>
      </div>
    </div>
  )
}

/* ── grounding 5-4-3-2-1 ── */
const GROUND_STEPS = [
  { n: 5, sense: 'things you can see', hint: 'look around slowly — name them out loud or in your head' },
  { n: 4, sense: 'things you can touch', hint: 'the chair, your sleeve, the table — notice texture & temperature' },
  { n: 3, sense: 'things you can hear', hint: 'near, then far — a fan, a bird, your own breath' },
  { n: 2, sense: 'things you can smell', hint: 'or two smells you love, if nothing is around' },
  { n: 1, sense: 'thing you can taste', hint: 'or one slow sip of water — really taste it' },
]
function GroundTab() {
  const [step, setStep] = useState(0)
  const [answers, setAnswers] = useState<string[]>(Array(5).fill(''))
  const done = step >= GROUND_STEPS.length
  return (
    <div className="flex flex-col gap-3 py-2">
      {!done ? (
        <>
          <div className="text-xs text-stone-500">
            Step {step + 1} of 5 — the 5-4-3-2-1 grounding technique
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <div className="text-lg font-semibold">
              Name <span className="text-orange-300">{GROUND_STEPS[step].n}</span> {GROUND_STEPS[step].sense}
            </div>
            <div className="mt-1 text-xs text-stone-500">{GROUND_STEPS[step].hint}</div>
            <textarea
              rows={2}
              className={inputCls + ' mt-3 resize-none'}
              placeholder="optional — jot them here…"
              value={answers[step]}
              onChange={(e) => setAnswers((a) => a.map((v, i) => (i === step ? e.target.value : v)))}
            />
          </div>
          <button
            onClick={() => setStep((s) => s + 1)}
            className="w-full rounded-xl bg-gradient-to-br from-[#ff8a5c] to-[#ff5e7a] py-2.5 text-sm font-semibold text-white"
          >
            {step === 4 ? 'Finish' : 'Next'}
          </button>
        </>
      ) : (
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <div className="text-3xl">🌱</div>
          <div className="font-medium">You did it — back here, in this moment.</div>
          <p className="max-w-xs text-xs text-stone-500">
            Notice your feet on the floor and one slow breath. You can redo this anytime the mind races.
          </p>
          <button onClick={() => { setStep(0); setAnswers(Array(5).fill('')) }} className="text-xs text-orange-300 underline">
            Start again
          </button>
        </div>
      )}
    </div>
  )
}

/* ── thought record (CBT) ── */
function ThoughtTab({ onSaved }: { onSaved: () => void }) {
  const [step, setStep] = useState(0)
  const [situation, setSituation] = useState('')
  const [feeling, setFeeling] = useState('')
  const [intensity, setIntensity] = useState(5)
  const [thought, setThought] = useState('')
  const [evidenceFor, setEvidenceFor] = useState('')
  const [evidenceAgainst, setEvidenceAgainst] = useState('')
  const [reframe, setReframe] = useState('')
  const steps = [
    { key: 'situation', label: 'What happened?', hint: 'Just the facts — where, when, who.', v: situation, set: setSituation },
    { key: 'feeling', label: 'Name the feeling', hint: 'sad, anxious, ashamed, angry — whatever fits.', v: feeling, set: setFeeling, intensity: true },
    { key: 'thought', label: 'What did your mind say?', hint: 'the automatic thought, word for word.', v: thought, set: setThought },
    { key: 'for', label: 'Evidence FOR the thought', hint: 'what supports it? be honest.', v: evidenceFor, set: setEvidenceFor },
    { key: 'against', label: 'Evidence AGAINST it', hint: 'what doesn\'t fit? past exceptions count.', v: evidenceAgainst, set: setEvidenceAgainst },
    { key: 'reframe', label: 'A fairer thought', hint: 'not fake-positive — just fair. What would you tell a friend in this spot?', v: reframe, set: setReframe },
  ]
  const cur = steps[step]
  function finish() {
    const text = `🧩 Thought record\n• Situation: ${situation}\n• Feeling: ${feeling} (${intensity}/10)\n• Mind said: "${thought}"\n• For: ${evidenceFor}\n• Against: ${evidenceAgainst}\n• Fairer take: ${reframe}`
    saveJournal({ id: crypto.randomUUID(), ts: Date.now(), kind: 'thought', text })
    onSaved()
  }
  return (
    <div className="flex flex-col gap-3 py-2">
      {step < steps.length ? (
        <>
          <div className="text-xs text-stone-500">Step {step + 1} of 6 — a classic CBT thought record</div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <div className="font-semibold">{cur.label}</div>
            <div className="mt-1 text-xs text-stone-500">{cur.hint}</div>
            <textarea
              rows={cur.intensity ? 1 : 2}
              className={inputCls + ' mt-3 resize-none'}
              value={cur.v}
              onChange={(e) => cur.set(e.target.value)}
            />
            {cur.intensity && (
              <div className="mt-3 flex items-center gap-3 text-xs text-stone-400">
                <span>intensity</span>
                <input type="range" min={1} max={10} value={intensity} onChange={(e) => setIntensity(+e.target.value)} className="flex-1 accent-orange-400" />
                <span className="w-8 text-right font-medium text-orange-300">{intensity}/10</span>
              </div>
            )}
          </div>
          <div className="flex gap-2">
            {step > 0 && (
              <button onClick={() => setStep((s) => s - 1)} className="rounded-xl border border-white/10 px-4 py-2.5 text-sm hover:bg-white/5">
                Back
              </button>
            )}
            <button
              onClick={() => setStep((s) => s + 1)}
              disabled={!cur.v.trim()}
              className="flex-1 rounded-xl bg-gradient-to-br from-[#ff8a5c] to-[#ff5e7a] py-2.5 text-sm font-semibold text-white disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </>
      ) : (
        <div className="flex flex-col items-center gap-3 py-4 text-center">
          <div className="text-3xl">🧩</div>
          <div className="font-medium">Save this to your journal?</div>
          <p className="max-w-xs text-xs text-stone-500">Looking back at fairer thoughts later is where the rewiring happens.</p>
          <div className="flex w-full gap-2">
            <button onClick={() => setStep(0)} className="flex-1 rounded-xl border border-white/10 py-2.5 text-sm hover:bg-white/5">
              Start over
            </button>
            <button onClick={finish} className="flex-1 rounded-xl bg-gradient-to-br from-[#ff8a5c] to-[#ff5e7a] py-2.5 text-sm font-semibold text-white">
              Save
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

/* ── journal (free-write — no bot friction) ── */
function JournalTab({
  onReflect,
  reflecting,
}: {
  onReflect: (e: JournalEntry) => Promise<string | null>
  reflecting: boolean
}) {
  const [draft, setDraft] = useState('')
  const [entries, setEntries] = useState<JournalEntry[]>(loadJournal())
  useEffect(() => setEntries(loadJournal()), [reflecting])
  return (
    <div className="flex flex-col gap-3 py-2">
      <p className="text-xs text-stone-500">
        No conversation needed. No judgment. Saved only on this device.
      </p>
      <textarea
        rows={4}
        className={inputCls + ' resize-none'}
        placeholder="Write freely — pour it all out…"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
      />
      <button
        onClick={() => {
          if (!draft.trim()) return
          saveJournal({ id: crypto.randomUUID(), ts: Date.now(), kind: 'free', text: draft.trim() })
          setDraft('')
          setEntries(loadJournal())
        }}
        disabled={!draft.trim()}
        className="w-full rounded-xl bg-gradient-to-br from-[#ff8a5c] to-[#ff5e7a] py-2.5 text-sm font-semibold text-white disabled:opacity-40"
      >
        Save entry
      </button>
      <div className="mt-1 flex flex-col gap-2">
        {entries.length === 0 && <div className="py-4 text-center text-xs text-stone-600">Your entries will live here.</div>}
        {entries.map((e) => (
          <div key={e.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <div className="flex items-center justify-between text-[11px] text-stone-500">
              <span>{new Date(e.ts).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</span>
              <button
                onClick={() => { if (confirm('Delete this entry?')) { deleteJournal(e.id); setEntries(loadJournal()) } }}
                className="rounded p-1 hover:bg-white/10 hover:text-red-300"
                aria-label="Delete entry"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed">{e.text}</div>
            {e.reflection ? (
              <div className="mt-2 rounded-lg bg-orange-300/10 px-2.5 py-2 text-xs italic text-orange-100/90">
                {e.reflection}
              </div>
            ) : (
              <button
                onClick={async () => {
                  const r = await onReflect(e)
                  if (r) {
                    updateJournal(e.id, { reflection: r })
                    setEntries(loadJournal())
                  }
                }}
                disabled={reflecting}
                className="mt-2 flex items-center gap-1.5 text-[11px] text-orange-300 hover:underline disabled:opacity-50"
              >
                <Sparkles className="h-3 w-3" /> {reflecting ? 'listening…' : 'one gentle line from Nanban'}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

/* ── mood trends ── */
const MOOD_SCORE: Record<string, { emoji: string; score: number }> = {
  good: { emoji: '🌤', score: 2 },
  calm: { emoji: '😌', score: 2 },
  anxious: { emoji: '😟', score: -1 },
  sad: { emoji: '😔', score: -1 },
  stressed: { emoji: '😣', score: -1 },
  overwhelmed: { emoji: '😵', score: -2 },
  lonely: { emoji: '🫥', score: -2 },
}
function MoodTab() {
  const moods = loadMoods()
  const { days, counts } = useMemo(() => {
    const byDay: Record<string, string[]> = {}
    const counts: Record<string, number> = {}
    for (const m of moods) {
      const d = new Date(m.ts).toDateString()
      ;(byDay[d] ||= []).push(m.mood)
      counts[m.mood] = (counts[m.mood] || 0) + 1
    }
    const days = Object.entries(byDay)
      .sort((a, b) => +new Date(b[0]) - +new Date(a[0]))
      .slice(0, 14)
    return { days, counts }
  }, [moods])

  if (!moods.length)
    return (
      <div className="py-8 text-center text-sm text-stone-500">
        No check-ins yet. On the home screen, tap how you're arriving — Calm, Anxious, Sad… — and patterns
        will show up here over days.
      </div>
    )
  return (
    <div className="flex flex-col gap-3 py-2">
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <div className="text-xs font-semibold uppercase tracking-widest text-stone-500">Last 14 days</div>
        <div className="mt-3 flex flex-col gap-2">
          {[...days].reverse().map(([d, ms]) => (
            <div key={d} className="flex items-center gap-2 text-xs">
              <span className="w-20 shrink-0 text-stone-500">{new Date(d).toLocaleDateString([], { weekday: 'short', day: 'numeric' })}</span>
              <span className="tracking-wide">{ms.map((m) => MOOD_SCORE[m]?.emoji || '·').join(' ')}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {Object.entries(counts)
          .sort((a, b) => b[1] - a[1])
          .map(([m, c]) => (
            <span key={m} className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-xs">
              {MOOD_SCORE[m]?.emoji} {m} × {c}
            </span>
          ))}
      </div>
      <p className="text-[11px] text-stone-600">
        Gentle reminder: patterns here are for self-awareness, not self-judgment. If heavy days cluster for
        2+ weeks, that's a genuinely good reason to talk to someone — Tele-MANAS 14416 can help you find care.
      </p>
    </div>
  )
}

/* ── shell ── */
export default function ToolsModal({
  onClose,
  onReflect,
  reflecting,
  onCrisis,
}: {
  onClose: () => void
  onReflect: (e: JournalEntry) => Promise<string | null>
  reflecting: boolean
  onCrisis: () => void
}) {
  const [tab, setTab] = useState<TabId>('breathe')
  const [, force] = useState(0)
  // journal reflections that surface risk should raise the banner too
  async function wrappedReflect(e: JournalEntry) {
    const risk = assessConversation([e.text])
    if (risk.level === 'crisis' || risk.level === 'concern') onCrisis()
    return onReflect(e)
  }
  return (
    <ModalShell title="Wellness tools" onClose={onClose}>
      <div className="mb-4 flex flex-wrap gap-1.5">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-full px-3 py-1.5 text-xs transition-colors ${
              tab === t.id ? 'bg-orange-400/20 text-orange-200' : 'border border-white/10 text-stone-400 hover:bg-white/5'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'breathe' && <BreatheTab />}
      {tab === 'ground' && <GroundTab />}
      {tab === 'thought' && <ThoughtTab onSaved={() => { setTab('journal'); force((x) => x + 1) }} />}
      {tab === 'journal' && <JournalTab onReflect={wrappedReflect} reflecting={reflecting} />}
      {tab === 'mood' && <MoodTab />}
    </ModalShell>
  )
}

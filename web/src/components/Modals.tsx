import { useEffect, useState } from 'react'
import { Brain, Phone, Trash2, X } from 'lucide-react'
import Orb from './Orb'
import { DEVICE_MODELS, PRESETS, type SettingsDTO } from '../lib/api'

export function ModalShell({
  title,
  onClose,
  children,
  hideClose = false,
}: {
  title?: string
  onClose?: () => void
  children: React.ReactNode
  hideClose?: boolean
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={hideClose ? undefined : onClose}
      />
      <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-[#201a15] shadow-2xl">
        {title && (
          <div className="flex items-center justify-between border-b border-white/5 px-5 py-4">
            <h3 className="font-semibold tracking-tight">{title}</h3>
            {!hideClose && (
              <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-white/10" aria-label="Close">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
        <div className="max-h-[70vh] overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  )
}

const inputCls =
  'w-full rounded-xl border border-white/10 bg-[#171310] px-3 py-2 text-sm placeholder:text-stone-600 focus:border-orange-300/40'

/* ── Settings ─────────────────────────────────────────────── */
export function SettingsModal({
  initial,
  voiceOn,
  onClose,
  onSave,
  onVoice,
  onReset,
}: {
  initial: SettingsDTO
  voiceOn: boolean
  onClose: () => void
  onSave: (s: SettingsDTO) => void
  onVoice: (v: boolean) => void
  onReset: () => void
}) {
  const [s, setS] = useState<SettingsDTO>(initial)
  return (
    <ModalShell title="Settings" onClose={onClose}>
      <div className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">AI brain</div>
      <select
        className={inputCls + ' mt-2'}
        value={s.preset}
        onChange={(e) => {
          const preset = e.target.value
          setS({ ...s, preset, baseUrl: PRESETS[preset]?.baseUrl || '', model: PRESETS[preset]?.model || '' })
        }}
      >
        {Object.entries(PRESETS).map(([k, v]) => (
          <option key={k} value={k}>
            {v.label}
          </option>
        ))}
      </select>
      {s.preset === 'device' ? (
        <div className="mt-3 flex flex-col gap-2">
          <select
            className={inputCls}
            value={s.model}
            onChange={(e) => setS({ ...s, model: e.target.value })}
          >
            {DEVICE_MODELS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
          <p className="text-[11px] leading-relaxed text-stone-500">
            🔒 The brain runs entirely on your device — conversations never leave it. Free forever, no
            key, works offline after the one-time download. Needs Chrome or Edge (WebGPU).
          </p>
        </div>
      ) : (
        <div className="mt-3 flex flex-col gap-2">
          <input
            className={inputCls}
            type="password"
            placeholder="API key"
            value={s.apiKey}
            onChange={(e) => setS({ ...s, apiKey: e.target.value })}
          />
          <input
            className={inputCls}
            placeholder="Base URL"
            value={s.baseUrl}
            onChange={(e) => setS({ ...s, baseUrl: e.target.value })}
          />
          <input
            className={inputCls}
            placeholder="Model"
            value={s.model}
            onChange={(e) => setS({ ...s, model: e.target.value })}
          />
          <p className="text-[11px] text-stone-500">
            Your key stays in this browser (local storage) and is only sent to the provider you chose.
          </p>
        </div>
      )}

      <div className="mt-5 text-[11px] font-semibold uppercase tracking-widest text-stone-500">Language</div>
      <select
        className={inputCls + ' mt-2'}
        value={s.lang || 'auto'}
        onChange={(e) => setS({ ...s, lang: e.target.value })}
      >
        <option value="auto">Auto (English default · mirrors what you write)</option>
        <option value="ta">தமிழ் — reply mostly in Tamil</option>
      </select>

      <div className="mt-5 text-[11px] font-semibold uppercase tracking-widest text-stone-500">Voice</div>
      <label className="mt-2 flex cursor-pointer items-center justify-between rounded-xl border border-white/10 px-3 py-2.5">
        <span className="text-sm">Nanban speaks replies aloud</span>
        <input
          type="checkbox"
          className="h-4 w-4 accent-orange-400"
          checked={voiceOn}
          onChange={(e) => onVoice(e.target.checked)}
        />
      </label>

      <button
        onClick={() => {
          onSave(s)
          onClose()
        }}
        className="mt-5 w-full rounded-xl bg-gradient-to-br from-[#ff8a5c] to-[#ff5e7a] py-2.5 text-sm font-semibold text-white"
      >
        Save settings
      </button>

      <div className="mt-5 border-t border-white/5 pt-4">
        <div className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Danger zone</div>
        <button
          onClick={() => {
            if (confirm('Start a brand new conversation? This clears the chat and everything Nanban remembers about you.')) {
              onReset()
              onClose()
            }
          }}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-red-400/30 py-2.5 text-sm text-red-300 hover:bg-red-500/10"
        >
          <Trash2 className="h-4 w-4" /> Start over (clear chat + memories)
        </button>
      </div>
    </ModalShell>
  )
}

/* ── Memories (with review flow: new items need your OK) ──── */
export function MemoriesModal({
  saved,
  pending,
  onKeep,
  onDismiss,
  onClear,
  onClose,
}: {
  saved: string[]
  pending: string[]
  onKeep: (i: number) => void
  onDismiss: (i: number) => void
  onClear: () => void
  onClose: () => void
}) {
  return (
    <ModalShell title="What Nanban remembers" onClose={onClose}>
      {pending.length > 0 && (
        <>
          <div className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-orange-300">
            New — your call ({pending.length})
          </div>
          <ul className="flex flex-col gap-2">
            {pending.map((m, i) => (
              <li
                key={'p' + i}
                className="rounded-xl border border-orange-300/25 bg-orange-300/[0.07] px-3 py-2 text-sm"
              >
                <div>{m}</div>
                <div className="mt-2 flex gap-2">
                  <button
                    onClick={() => onKeep(i)}
                    className="rounded-lg bg-orange-400/20 px-3 py-1 text-xs font-medium text-orange-200 hover:bg-orange-400/30"
                  >
                    Keep
                  </button>
                  <button
                    onClick={() => onDismiss(i)}
                    className="rounded-lg border border-white/10 px-3 py-1 text-xs text-stone-400 hover:bg-white/5"
                  >
                    Forget it
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <div className="my-4 border-t border-white/5" />
        </>
      )}

      {saved.length === 0 && pending.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <Brain className="h-8 w-8 text-stone-600" />
          <p className="text-sm text-stone-400">
            Nothing remembered yet. As you talk, I'll gently keep track of what matters to you — and new
            memories always ask for your OK first.
          </p>
        </div>
      ) : saved.length > 0 ? (
        <>
          <div className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-stone-500">Kept</div>
          <ul className="flex flex-col gap-2">
            {saved.map((m, i) => (
              <li key={i} className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm">
                {m}
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <p className="mt-4 text-[11px] leading-relaxed text-stone-500">
        This is everything stored about you — full transparency, always. Deleting is instant and forever.
      </p>
      {saved.length > 0 && (
        <button
          onClick={() => {
            if (confirm('Delete everything Nanban remembers about you?')) onClear()
          }}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-red-400/30 py-2 text-sm text-red-300 hover:bg-red-500/10"
        >
          <Trash2 className="h-4 w-4" /> Delete all memories
        </button>
      )}
    </ModalShell>
  )
}

/* ── Crisis resources ─────────────────────────────────────── */
const HELPLINES = [
  { name: 'Tele-MANAS', num: '14416', desc: 'Govt. of India · free · 24×7 · Tamil, English, Hindi & more' },
  { name: 'KIRAN', num: '1800-599-0019', desc: 'Mental health helpline · free · 24×7' },
  { name: 'iCall', num: '9152987821', desc: 'Counselling support · Mon–Sat, 10am–8pm' },
  { name: 'Emergency', num: '112', desc: 'Immediate danger — call now' },
]

export function ResourcesModal({ onClose }: { onClose: () => void }) {
  return (
    <ModalShell title="You are not alone" onClose={onClose}>
      <p className="text-sm leading-relaxed text-stone-300">
        If you're going through something heavy, talking to a trained human can genuinely help. These are
        free and confidential:
      </p>
      <div className="mt-4 flex flex-col gap-2">
        {HELPLINES.map((h) => (
          <a
            key={h.num}
            href={`tel:${h.num.replace(/[^0-9]/g, '')}`}
            className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-3 hover:border-orange-300/30"
          >
            <Phone className="mt-0.5 h-4 w-4 shrink-0 text-orange-300" />
            <span>
              <span className="block text-sm font-medium">
                {h.name} · <span className="text-orange-200">{h.num}</span>
              </span>
              <span className="block text-xs text-stone-500">{h.desc}</span>
            </span>
          </a>
        ))}
      </div>
      <p className="mt-4 text-[11px] leading-relaxed text-stone-500">
        Outside India: <span className="text-stone-300">findahelpline.com</span> lists free helplines
        worldwide. Reaching out for support is a sign of strength, never weakness — and telling even one
        person you trust today can lighten the load.
      </p>
    </ModalShell>
  )
}

/* ── Breathing exercise ───────────────────────────────────── */
const PHASES = [
  { t: 'Breathe in…', d: 4000, scale: 1.35 },
  { t: 'Hold…', d: 7000, scale: 1.35 },
  { t: 'Let go…', d: 8000, scale: 1.0 },
]

export function BreathingModal({ onClose }: { onClose: () => void }) {
  const [i, setI] = useState(0)
  const phase = PHASES[i]
  useEffect(() => {
    const t = setTimeout(() => setI((v) => (v + 1) % PHASES.length), phase.d)
    return () => clearTimeout(t)
  }, [i, phase.d])

  return (
    <ModalShell title="Breathe with me" onClose={onClose}>
      <div className="flex flex-col items-center gap-6 py-6">
        <div className="flex h-56 items-center justify-center">
          <div
            className="breath-circle h-36 w-36"
            style={{ transform: `scale(${phase.scale})`, transitionDuration: phase.d + 'ms' }}
          />
        </div>
        <div className="text-center">
          <div className="text-lg font-medium">{phase.t}</div>
          <div className="mt-1 text-xs text-stone-500">in 4 · hold 7 · out 8 — a few rounds is plenty</div>
        </div>
      </div>
    </ModalShell>
  )
}

/* ── First-run consent ────────────────────────────────────── */
export function ConsentModal({ onBegin }: { onBegin: () => void }) {
  return (
    <ModalShell hideClose>
      <div className="flex flex-col items-center text-center">
        <Orb size={56} />
        <h2 className="mt-4 text-xl font-semibold tracking-tight">Welcome to Nanban</h2>
        <p className="mt-1 text-sm text-stone-400">நண்பன் — "friend". That's all I'm trying to be.</p>
      </div>
      <ul className="mt-5 flex flex-col gap-2.5 text-sm text-stone-300">
        <li>🫂 I listen without judgement — vent, reflect, or just sit with feelings.</li>
        <li>🔒 Private by design: my brain runs on your device — your words never leave it. First chat downloads it once, then it's fast and works offline.</li>
        <li>🧠 I remember what you share between chats — you can view or delete it anytime in "What I remember".</li>
        <li>🎙️ Tap the mic to talk out loud; I'll speak back. Works best in Chrome.</li>
        <li>
          ⚕️ I'm an AI companion, <b>not a therapist or medical service</b>. If you're struggling, real help:
          Tele-MANAS <b>14416</b> (24×7, free) or 112 in an emergency.
        </li>
      </ul>
      <button
        onClick={onBegin}
        className="mt-6 w-full rounded-xl bg-gradient-to-br from-[#ff8a5c] to-[#ff5e7a] py-3 text-sm font-semibold text-white"
      >
        I understand — let's begin
      </button>
    </ModalShell>
  )
}

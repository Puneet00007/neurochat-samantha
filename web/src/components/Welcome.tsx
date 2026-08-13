import Orb from './Orb'

const MOODS = ['Calm', 'Anxious', 'Sad', 'Stressed', 'Overwhelmed', 'Lonely', 'Good']

const SUGGESTIONS = [
  {
    title: 'I need to vent',
    desc: "Say anything — I'll just listen.",
    msg: 'I need to vent about something. Can I just talk?',
  },
  {
    title: "I'm feeling anxious",
    desc: "Let's slow things down together.",
    msg: "I'm feeling anxious right now. Can you sit with me?",
  },
  {
    title: 'Help me unwind before sleep',
    desc: 'A gentle wind-down for the night.',
    msg: 'Help me unwind and calm down before sleep.',
  },
  {
    title: 'Something good happened',
    desc: 'Tell me about it!',
    msg: 'Something good happened today! Want to hear about it?',
  },
]

export default function Welcome({
  onMood,
  onPick,
}: {
  onMood: (mood: string) => void
  onPick: (msg: string) => void
}) {
  return (
    <div className="msg-in flex flex-col items-center pb-6 pt-10 text-center">
      <Orb size={72} />
      <h2 className="mt-6 text-2xl font-semibold tracking-tight">How are you arriving today?</h2>
      <p className="mt-2 max-w-md text-sm text-stone-400">
        I'm Nanban — a friend who listens, without judgement. Type below, or tap the mic and just talk.
      </p>

      <div className="mt-6 flex max-w-lg flex-wrap justify-center gap-2">
        {MOODS.map((m) => (
          <button
            key={m}
            onClick={() => onMood(m)}
            className="rounded-full border border-white/10 bg-white/5 px-3.5 py-1.5 text-sm text-stone-200 hover:border-orange-300/40 hover:bg-white/10"
          >
            {m}
          </button>
        ))}
      </div>

      <div className="mt-8 grid w-full max-w-xl grid-cols-1 gap-3 sm:grid-cols-2">
        {SUGGESTIONS.map((s) => (
          <button
            key={s.title}
            onClick={() => onPick(s.msg)}
            className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-left hover:border-orange-300/30 hover:bg-white/[0.07]"
          >
            <div className="text-sm font-medium">{s.title}</div>
            <div className="mt-1 text-xs text-stone-500">{s.desc}</div>
          </button>
        ))}
      </div>
    </div>
  )
}

import { useState } from 'react'
import Orb from './Orb'
import { ModalShell } from './Modals'

export default function OnboardingModal({
  onDone,
}: {
  onDone: (profile: { name: string; carrying: string }) => void
}) {
  const [name, setName] = useState('')
  const [carrying, setCarrying] = useState('')
  return (
    <ModalShell hideClose>
      <div className="flex flex-col items-center text-center">
        <Orb size={48} />
        <h2 className="mt-4 text-xl font-semibold tracking-tight">A little about you</h2>
        <p className="mt-1 text-sm text-stone-400">
          Both are optional, stored only on your device — they just help me meet you where you are.
        </p>
      </div>
      <div className="mt-5 flex flex-col gap-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-stone-400">What should I call you?</label>
          <input
            className="w-full rounded-xl border border-white/10 bg-[#171310] px-3 py-2.5 text-sm placeholder:text-stone-600"
            placeholder="a name or nickname…"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-stone-400">
            What's been sitting heaviest on you lately? <span className="text-stone-600">(totally optional)</span>
          </label>
          <textarea
            rows={3}
            className="w-full resize-none rounded-xl border border-white/10 bg-[#171310] px-3 py-2.5 text-sm placeholder:text-stone-600"
            placeholder="exams, family stuff, sleep, just… everything…"
            value={carrying}
            onChange={(e) => setCarrying(e.target.value)}
            maxLength={300}
          />
        </div>
        <button
          onClick={() => onDone({ name: name.trim(), carrying: carrying.trim() })}
          className="mt-1 w-full rounded-xl bg-gradient-to-br from-[#ff8a5c] to-[#ff5e7a] py-3 text-sm font-semibold text-white"
        >
          {name.trim() || carrying.trim() ? 'Save & start talking' : 'Skip — start talking'}
        </button>
        <p className="text-center text-[11px] text-stone-600">
          You can change this anytime: Settings → reset, or ask me to forget it.
        </p>
      </div>
    </ModalShell>
  )
}

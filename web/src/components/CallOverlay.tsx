import { PhoneOff } from 'lucide-react'
import Orb from './Orb'

export default function CallOverlay({
  listening,
  speaking,
  thinking,
  userText,
  assistantText,
  interim,
  onEnd,
}: {
  listening: boolean
  speaking: boolean
  thinking: boolean
  userText: string
  assistantText: string
  interim: string
  onEnd: () => void
}) {
  const state = listening ? 'Listening…' : thinking ? 'Thinking…' : speaking ? 'Nanban is speaking' : 'Tap the mic…'
  return (
    <div className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-8 bg-[#0d0a08]/97 px-6">
      <div className="absolute left-0 right-0 top-8 text-center text-xs tracking-widest text-stone-500">
        VOICE CALL · NANBAN
      </div>

      <Orb size={150} speaking={speaking || thinking} listening={listening} />

      <div className="text-sm font-medium text-stone-300">{state}</div>

      <div className="flex min-h-[120px] w-full max-w-md flex-col items-center gap-4 text-center">
        {(userText || interim) && (
          <div className="text-sm italic text-stone-500">
            “{interim || userText}”
          </div>
        )}
        {assistantText && (
          <div className="text-lg leading-relaxed text-stone-100">{assistantText}</div>
        )}
      </div>

      <button
        onClick={onEnd}
        className="mt-2 flex items-center gap-2 rounded-full border border-red-400/40 bg-red-500/10 px-6 py-3 text-sm font-medium text-red-300 hover:bg-red-500/20"
      >
        <PhoneOff className="h-4 w-4" /> End call
      </button>

      <p className="absolute bottom-8 px-6 text-center text-[11px] text-stone-600">
        Not a therapist. In crisis: Tele-MANAS 14416 (24×7, free) · 112
      </p>
    </div>
  )
}

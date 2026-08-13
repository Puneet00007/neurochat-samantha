import Orb from './Orb'

export interface Msg {
  id: number
  role: 'user' | 'assistant'
  text: string
  offline?: boolean
}

/** minimal markdown: **bold** + line breaks (the persona avoids heavier md) */
function renderText(t: string) {
  return t.split(/(\*\*[^*]+\*\*)/g).map((p, i) =>
    p.startsWith('**') && p.endsWith('**') ? (
      <strong key={i}>{p.slice(2, -2)}</strong>
    ) : (
      <span key={i}>{p}</span>
    )
  )
}

export function AssistantRow({
  text,
  speaking,
  offline,
}: {
  text: string
  speaking: boolean
  offline?: boolean
}) {
  return (
    <div className="msg-in flex gap-3.5">
      <Orb size={26} speaking={speaking} />
      <div className="min-w-0 pt-0.5">
        <div className="whitespace-pre-wrap break-words leading-relaxed text-[15px] text-stone-100">
          {renderText(text)}
        </div>
        {offline && (
          <div className="mt-1.5 text-[11px] italic text-stone-500">
            offline reply — connection hiccup, full brain reconnecting
          </div>
        )}
      </div>
    </div>
  )
}

export function UserRow({ text }: { text: string }) {
  return (
    <div className="msg-in ml-auto w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-2xl border border-white/5 bg-[#34271f] px-4 py-2.5 text-[15px] leading-relaxed">
      {text}
    </div>
  )
}

export function TypingRow() {
  return (
    <div className="msg-in flex items-center gap-3.5">
      <Orb size={26} speaking />
      <span className="flex items-center gap-1.5 pt-1">
        <span className="tdot" />
        <span className="tdot" />
        <span className="tdot" />
      </span>
    </div>
  )
}

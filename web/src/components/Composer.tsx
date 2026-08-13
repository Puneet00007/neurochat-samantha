import { useEffect, useRef, useState } from 'react'
import { ArrowUp, Mic, Phone } from 'lucide-react'
import { createRecognizer, stopSpeak } from '../lib/speech'

export default function Composer({
  sending,
  onSend,
  onListening,
  onCall,
  lang = 'en-IN',
}: {
  sending: boolean
  onSend: (text: string) => void
  onListening: (on: boolean) => void
  onCall: () => void
  lang?: string
}) {
  const [value, setValue] = useState('')
  const [listening, setListening] = useState(false)
  const taRef = useRef<HTMLTextAreaElement>(null)
  const finalRef = useRef('')
  const onSendRef = useRef(onSend)
  onSendRef.current = onSend
  const onListeningRef = useRef(onListening)
  onListeningRef.current = onListening
  const recBundle = useRef<{ rec: ReturnType<typeof createRecognizer>; lang: string } | null>(null)

  function getRec() {
    if (!recBundle.current || recBundle.current.lang !== lang) {
      recBundle.current = {
        lang,
        rec: createRecognizer(
          {
            onInterim: (t) => setValue(t),
            onFinal: (t) => {
              finalRef.current = t
              setValue(t)
              setTimeout(() => {
                const txt = finalRef.current.trim()
                finalRef.current = ''
                if (txt) {
                  onSendRef.current(txt)
                  setValue('')
                }
              }, 350)
            },
            onState: (on) => {
              setListening(on)
              onListeningRef.current(on)
            },
          },
          lang
        ),
      }
    }
    return recBundle.current.rec
  }

  // auto-grow textarea
  useEffect(() => {
    const el = taRef.current
    if (el) {
      el.style.height = '0px'
      el.style.height = Math.min(el.scrollHeight, 160) + 'px'
    }
  }, [value])

  function submit() {
    const t = value.trim()
    if (!t || sending) return
    onSend(t)
    setValue('')
  }

  function onKey(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      submit()
    }
  }

  function toggleMic() {
    const rec = getRec()
    if (!rec.supported) {
      alert('Voice input needs a Chromium browser (Chrome/Edge works best). You can still type!')
      return
    }
    if (listening) {
      rec.stop()
    } else {
      stopSpeak()
      rec.start()
    }
  }

  return (
    <div className="w-full px-4 pb-4">
      <div className="mx-auto max-w-3xl">
        <div
          className={[
            'flex items-end gap-2 rounded-3xl border bg-[#221b16] p-2 transition-colors',
            listening ? 'border-red-400/40' : 'border-white/10 focus-within:border-orange-300/40',
          ].join(' ')}
        >
          <textarea
            ref={taRef}
            rows={1}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={onKey}
            placeholder={listening ? 'Listening… speak naturally' : 'Share what’s on your mind…'}
            className="max-h-40 flex-1 resize-none bg-transparent px-3 py-2 text-[15px] placeholder:text-stone-500"
          />
          <button
            onClick={toggleMic}
            title={listening ? 'Stop listening' : 'Talk to Nanban'}
            className={[
              'rounded-full p-2.5 transition-colors',
              listening ? 'mic-live bg-red-500/20 text-red-300' : 'text-stone-300 hover:bg-white/10',
            ].join(' ')}
          >
            <Mic className="h-5 w-5" />
          </button>
          <button
            onClick={onCall}
            title="Voice call mode — talk hands-free"
            className="rounded-full p-2.5 text-stone-300 transition-colors hover:bg-white/10 hover:text-orange-200"
          >
            <Phone className="h-5 w-5" />
          </button>
          <button
            onClick={submit}
            disabled={!value.trim() || sending}
            title="Send"
            className="rounded-full bg-gradient-to-br from-[#ff8a5c] to-[#ff5e7a] p-2.5 text-white transition-opacity disabled:opacity-30"
          >
            <ArrowUp className="h-5 w-5" />
          </button>
        </div>
        <p className="mt-2 text-center text-[11px] leading-relaxed text-stone-500">
          Nanban is an AI companion for emotional support — not a therapist or medical service. In
          crisis: <span className="text-stone-400">Tele-MANAS 14416</span> (24×7, free) · Emergency 112
        </p>
      </div>
    </div>
  )
}

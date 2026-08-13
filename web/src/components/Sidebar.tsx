import { Brain, HeartHandshake, HeartPulse, Plus, Settings, X } from 'lucide-react'
import Orb from './Orb'

export type SidebarAction = 'tools' | 'resources' | 'memories' | 'settings'

interface Props {
  mobileOpen: boolean
  onCloseMobile: () => void
  onNewChat: () => void
  onAction: (a: SidebarAction) => void
  pendingCount?: number
}

const ITEMS: { key: SidebarAction; label: string; desc: string; icon: any }[] = [
  { key: 'tools', label: 'Wellness tools', desc: 'Breathe · ground · journal · mood', icon: HeartPulse },
  { key: 'resources', label: 'Crisis support', desc: 'Helplines & care', icon: HeartHandshake },
  { key: 'memories', label: 'What I remember', desc: 'Review, keep or delete', icon: Brain },
  { key: 'settings', label: 'Settings', desc: 'Brain, voice, data', icon: Settings },
]

function Panel({
  onNewChat,
  onAction,
  onCloseMobile,
  pendingCount = 0,
  isMobile,
}: { isMobile?: boolean } & Omit<Props, 'mobileOpen'>) {
  return (
    <div className="flex h-full w-72 flex-col border-r border-white/5 bg-[#14100d]">
      <div className="flex items-center gap-3 px-4 pb-2 pt-4">
        <Orb size={30} />
        <div className="min-w-0">
          <div className="font-semibold tracking-tight">Nanban</div>
          <div className="text-[11px] text-stone-400">நண்பன் · a friend who listens</div>
        </div>
        {isMobile && (
          <button onClick={onCloseMobile} className="ml-auto rounded-lg p-1.5 hover:bg-white/10" aria-label="Close menu">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="px-3 pt-2">
        <button
          onClick={onNewChat}
          className="flex w-full items-center gap-2 rounded-xl border border-white/10 px-3 py-2.5 text-sm font-medium hover:bg-white/5"
        >
          <Plus className="h-4 w-4 text-orange-300" /> New conversation
        </button>
      </div>

      <div className="px-5 pb-1 pt-5 text-[10px] font-semibold uppercase tracking-widest text-stone-500">
        Wellness
      </div>
      <nav className="flex flex-col gap-0.5 px-3">
        {ITEMS.map((it) => (
          <button
            key={it.key}
            onClick={() => onAction(it.key)}
            className="relative flex items-center gap-3 rounded-xl px-2.5 py-2.5 text-left hover:bg-white/5"
          >
            <it.icon className="h-4 w-4 shrink-0 text-orange-200/80" />
            <span className="min-w-0">
              <span className="block truncate text-sm">{it.label}</span>
              <span className="block text-[11px] text-stone-500">{it.desc}</span>
            </span>
            {it.key === 'memories' && pendingCount > 0 && (
              <span className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-orange-400/25 px-2 py-0.5 text-[10px] font-semibold text-orange-200">
                {pendingCount} new
              </span>
            )}
          </button>
        ))}
      </nav>

      <div className="mt-auto px-5 py-4 text-[10.5px] leading-relaxed text-stone-500">
        Nanban is an AI companion for emotional support — not a therapist or medical service.{' '}
        <span className="text-stone-400">In crisis: Tele-MANAS 14416 (24×7, free).</span>
      </div>
    </div>
  )
}

export default function Sidebar(props: Props) {
  return (
    <>
      {/* Desktop */}
      <aside className="hidden md:block">
        <Panel {...props} />
      </aside>
      {/* Mobile overlay */}
      {props.mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={props.onCloseMobile} />
          <div className="absolute inset-y-0 left-0">
            <Panel {...props} isMobile />
          </div>
        </div>
      )}
    </>
  )
}

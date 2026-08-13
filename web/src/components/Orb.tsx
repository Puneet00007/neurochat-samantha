export default function Orb({
  size = 32,
  speaking = false,
  listening = false,
}: {
  size?: number
  speaking?: boolean
  listening?: boolean
}) {
  return (
    <span
      className={[
        'orb-core orb-glow inline-block shrink-0 rounded-full',
        speaking ? 'orb-speaking' : '',
        listening ? 'orb-listening' : '',
      ].join(' ')}
      style={{ width: size, height: size }}
      aria-hidden
    />
  )
}

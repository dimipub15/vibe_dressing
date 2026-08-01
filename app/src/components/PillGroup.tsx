export default function PillGroup<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { id: T; label: string; emoji?: string }[]
  value: T | null
  onChange: (id: T) => void
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          type="button"
          key={o.id}
          onClick={() => onChange(o.id)}
          className={`rounded-full border-[1.5px] px-3 py-1.5 text-[11.5px] font-semibold transition ${
            value === o.id ? 'border-accent bg-accent-soft text-accent' : 'border-line bg-paper text-ink'
          }`}
        >
          {o.emoji ? `${o.emoji} ` : ''}
          {o.label}
        </button>
      ))}
    </div>
  )
}

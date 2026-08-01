export default function MultiPillGroup<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { id: T; label: string; emoji?: string }[]
  value: T[]
  onChange: (ids: T[]) => void
}) {
  function toggle(id: T) {
    onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id])
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          type="button"
          key={o.id}
          onClick={() => toggle(o.id)}
          className={`rounded-full border-[1.5px] px-3 py-1.5 text-[11.5px] font-semibold transition ${
            value.includes(o.id) ? 'border-accent bg-accent-soft text-accent' : 'border-line bg-paper text-ink'
          }`}
        >
          {o.emoji ? `${o.emoji} ` : ''}
          {o.label}
        </button>
      ))}
    </div>
  )
}

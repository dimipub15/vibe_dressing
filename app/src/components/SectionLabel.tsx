import type { ReactNode } from 'react'

export default function SectionLabel({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-2.5 flex items-center justify-between text-[11.5px] font-bold uppercase tracking-[0.12em] text-muted">
      <span>{children}</span>
      {right && <span className="text-xs font-semibold normal-case tracking-normal">{right}</span>}
    </div>
  )
}

import type { ReactNode } from 'react'
import BottomNav from './BottomNav'

export default function AppShell({ children, showNav = true }: { children: ReactNode; showNav?: boolean }) {
  return (
    <div className="flex min-h-screen justify-center bg-shell px-0 py-0 sm:px-3 sm:py-6">
      <div className="flex min-h-screen w-full max-w-md flex-col bg-paper sm:min-h-[calc(100vh-3rem)] sm:rounded-[34px] sm:shadow-2xl sm:border sm:border-line overflow-hidden">
        <div className="flex-1">{children}</div>
        {showNav && <BottomNav />}
      </div>
    </div>
  )
}

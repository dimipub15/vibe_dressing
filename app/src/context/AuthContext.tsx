import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { dataService } from '../services/data'
import type { UserProfile } from '../types'

interface AuthContextValue {
  user: UserProfile | null
  loading: boolean
  signUp: (email: string, password: string, firstName: string) => Promise<void>
  signIn: (email: string, password: string) => Promise<void>
  signOutUser: () => Promise<void>
  updateProfile: (patch: Partial<Omit<UserProfile, 'id'>>) => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const unsubscribe = dataService.onAuthChange((u) => {
      setUser(u)
      setLoading(false)
    })
    return unsubscribe
  }, [])

  const value: AuthContextValue = {
    user,
    loading,
    signUp: async (email, password, firstName) => {
      await dataService.signUp(email, password, firstName)
    },
    signIn: async (email, password) => {
      await dataService.signIn(email, password)
    },
    signOutUser: async () => {
      await dataService.signOutUser()
    },
    updateProfile: async (patch) => {
      if (!user) return
      await dataService.updateProfile(user.id, patch)
    },
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}

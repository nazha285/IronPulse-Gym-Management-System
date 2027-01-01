import { useState, type ReactNode } from 'react'
import { AuthContext, type User } from './AuthContext'
import { USER_KEY, tokenStore } from './api'

function loadUser(): User | null {
  try {
    const raw = localStorage.getItem(USER_KEY)
    return raw && tokenStore.get() ? (JSON.parse(raw) as User) : null
  } catch {
    return null
  }
}

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(loadUser)

  const signIn = (s: { token: string; user: User }) => {
    tokenStore.set(s.token)
    localStorage.setItem(USER_KEY, JSON.stringify(s.user))
    setUser(s.user)
  }
  const signOut = () => {
    tokenStore.clear()
    setUser(null)
  }

  return <AuthContext.Provider value={{ user, signIn, signOut }}>{children}</AuthContext.Provider>
}

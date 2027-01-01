import { createContext, useContext } from 'react'

export type Role = 'manager' | 'trainer' | 'member'

export type User = {
  account_id: number
  email: string
  role: Role
  gym_id: number | null
  member_id: number | null
  trainer_id: number | null
}

export type AuthValue = {
  user: User | null
  signIn: (session: { token: string; user: User }) => void
  signOut: () => void
}

export const AuthContext = createContext<AuthValue>({
  user: null,
  signIn: () => {},
  signOut: () => {},
})

export const useAuth = () => useContext(AuthContext)
export const homeFor = (role: Role) => `/${role}`

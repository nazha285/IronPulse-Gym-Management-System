import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { api } from '../api'
import { useAuth, type User } from '../AuthContext'
import { AuthShell, Button, Field, FormError, inputClass } from '../components/ui'

export default function Activate() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const session = await api.post<{ token: string; user: User }>('/api/auth/activate', { email, password })
      signIn(session)
      navigate('/trainer')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell title="Activate trainer account">
      <p className="muted" style={{ marginBottom: 12 }}>
        Use the email your manager invited you with, and choose a password.
      </p>
      <form onSubmit={submit} className="form">
        <Field label="Invited email">
          <input className={inputClass} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="New password (min 6 characters)">
          <input className={inputClass} type="password" minLength={6} required value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <FormError error={error} />
        <Button type="submit" disabled={busy} className="block">
          {busy ? 'Activating…' : 'Activate account'}
        </Button>
      </form>
    </AuthShell>
  )
}

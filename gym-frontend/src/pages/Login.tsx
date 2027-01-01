import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { api } from '../api'
import { homeFor, useAuth, type User } from '../AuthContext'
import { AuthShell, Button, Field, FormError, inputClass } from '../components/ui'

export default function Login() {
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
      const session = await api.post<{ token: string; user: User }>('/api/auth/login', { email, password })
      signIn(session)
      navigate(homeFor(session.user.role))
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell title="Login">
      <form onSubmit={submit} className="form">
        <Field label="Email">
          <input className={inputClass} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Password">
          <input className={inputClass} type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <FormError error={error} />
        <Button type="submit" disabled={busy} className="block">
          {busy ? 'Signing in…' : 'Login'}
        </Button>
      </form>
      <div className="auth-links">
        <p>
          New member? <Link to="/register">Create an account</Link>
        </p>
        <p>
          Invited as a trainer? <Link to="/activate">Activate your account</Link>
        </p>
      </div>
      <p className="demo">Demo logins (password Password123): manager1@gym.com, alice.smith@gym.com, john.doe@email.com</p>
    </AuthShell>
  )
}

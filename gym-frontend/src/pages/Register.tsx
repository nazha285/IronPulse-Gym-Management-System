import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { api } from '../api'
import { useAuth, type User } from '../AuthContext'
import { AuthShell, Button, Field, FormError, inputClass } from '../components/ui'
import { money } from '../format'
import { useApi } from '../hooks'
import type { GymOption, GymOptions } from '../types/api'

export default function Register() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const gyms = useApi<GymOption[]>('/api/public/gyms')

  const [gymId, setGymId] = useState<number | null>(null)
  const options = useApi<GymOptions>(gymId ? `/api/public/gyms/${gymId}/options` : '/api/public/gyms/0/options')

  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone_number: '',
    password: '',
    gender: '',
  })
  const [planId, setPlanId] = useState<number | null>(null)
  const [trainingId, setTrainingId] = useState<number | null>(null)
  const [methodId, setMethodId] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value })

  function chooseGym(id: number | null) {
    setGymId(id)
    setPlanId(null)
    setTrainingId(null)
    setMethodId(null)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!gymId || !planId || !methodId) {
      setError('Please choose a gym, a membership plan and a payment method')
      return
    }
    setBusy(true)
    setError('')
    try {
      const session = await api.post<{ token: string; user: User }>('/api/auth/register', {
        ...form,
        gym_id: gymId,
        membership_plan_id: planId,
        training_plan_id: trainingId,
        payment_method_id: methodId,
      })
      signIn(session)
      navigate('/member')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const opt = gymId ? options.data : null

  return (
    <AuthShell title="Join as a member" wide>
      <form onSubmit={submit} className="form cols-2">
        <Field label="First name">
          <input className={inputClass} required value={form.first_name} onChange={set('first_name')} />
        </Field>
        <Field label="Last name">
          <input className={inputClass} required value={form.last_name} onChange={set('last_name')} />
        </Field>
        <Field label="Email">
          <input className={inputClass} type="email" required value={form.email} onChange={set('email')} />
        </Field>
        <Field label="Phone">
          <input className={inputClass} required value={form.phone_number} onChange={set('phone_number')} />
        </Field>
        <Field label="Gym access profile">
          <select className={inputClass} value={form.gender} onChange={set('gender')} required>
            <option value="">Choose an access profile…</option>
            <option value="Female">Female</option>
            <option value="Male">Male</option>
            <option value="Other">Other</option>
          </select>
        </Field>
        <Field label="Password (min 6 characters)">
          <input className={inputClass} type="password" minLength={6} required value={form.password} onChange={set('password')} />
        </Field>
        <p className="hint span-2" style={{ marginTop: -4 }}>
          The access profile is used only to verify eligibility for women-only, men-only, and mixed access sessions.
        </p>

        <Field label="Gym" className="span-2">
          <select className={inputClass} value={gymId ?? ''} onChange={(e) => chooseGym(e.target.value ? Number(e.target.value) : null)}>
            <option value="">Choose a gym…</option>
            {gyms.data?.map((g) => (
              <option key={g.Gym_ID} value={g.Gym_ID}>
                {g.Name} — {g.Location}
              </option>
            ))}
          </select>
        </Field>

        {opt && (
          <>
            <Field label="Membership plan">
              <select className={inputClass} value={planId ?? ''} onChange={(e) => setPlanId(e.target.value ? Number(e.target.value) : null)}>
                <option value="">Choose a plan…</option>
                {opt.membership_plans.map((p) => (
                  <option key={p.Membership_Plan_ID} value={p.Membership_Plan_ID}>
                    {p.Plan_Name} ({p.Duration_Months} mo) — {money(p.Price)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Personal training (optional)">
              <select className={inputClass} value={trainingId ?? ''} onChange={(e) => setTrainingId(e.target.value ? Number(e.target.value) : null)}>
                <option value="">No personal training</option>
                {opt.training_plans.map((p) => (
                  <option key={p.Training_Plan_ID} value={p.Training_Plan_ID}>
                    {p.Plan_Name} — {money(p.Price)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Payment method" className="span-2">
              <select className={inputClass} value={methodId ?? ''} onChange={(e) => setMethodId(e.target.value ? Number(e.target.value) : null)}>
                <option value="">Choose a method…</option>
                {opt.payment_methods.map((m) => (
                  <option key={m.Payment_Method_ID} value={m.Payment_Method_ID}>
                    {m.Method_Name}
                  </option>
                ))}
              </select>
            </Field>
          </>
        )}

        <div className="span-2 form">
          <FormError error={error} />
          <Button type="submit" disabled={busy} className="block">
            {busy ? 'Creating account…' : 'Create account'}
          </Button>
        </div>
      </form>
    </AuthShell>
  )
}

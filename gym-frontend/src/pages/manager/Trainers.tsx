import { useState, type FormEvent } from 'react'
import { api } from '../../api'
import Icon from '../../components/Icon'
import { Badge, Button, Card, Field, FormError, Modal, Status, TableWrap, Tabs, inputClass } from '../../components/ui'
import { day } from '../../format'
import { useApi } from '../../hooks'
import type { AssignmentRow, MemberRow, ShiftRow, TrainerRow } from '../../types/api'

const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

export default function ManagerTrainers() {
  const trainers = useApi<TrainerRow[]>('/api/manager/trainers')
  const assignments = useApi<AssignmentRow[]>('/api/manager/assignments')
  const members = useApi<MemberRow[]>('/api/manager/members')
  const [tab, setTab] = useState<'trainers' | 'assignments'>('trainers')
  const [inviting, setInviting] = useState(false)
  const [shiftsFor, setShiftsFor] = useState<TrainerRow | null>(null)

  const [trainerId, setTrainerId] = useState('')
  const [memberId, setMemberId] = useState('')
  const [assignError, setAssignError] = useState('')

  async function remove(t: TrainerRow) {
    if (!confirm(`Delete trainer ${t.First_Name} ${t.Last_Name}? Trainers with assignment history cannot be deleted.`)) return
    try {
      await api.del(`/api/manager/trainers/${t.Trainer_ID}`)
      trainers.reload()
      assignments.reload()
    } catch (e) {
      alert((e as Error).message)
    }
  }

  async function assign(e: FormEvent) {
    e.preventDefault()
    setAssignError('')
    try {
      await api.post('/api/manager/assignments', { trainer_id: Number(trainerId), member_id: Number(memberId) })
      setTrainerId('')
      setMemberId('')
      trainers.reload()
      assignments.reload()
      members.reload()
    } catch (err) {
      setAssignError((err as Error).message)
    }
  }

  async function endAssignment(a: AssignmentRow) {
    try {
      await api.put(`/api/manager/assignments/${a.Assignment_ID}/end`)
      trainers.reload()
      assignments.reload()
      members.reload()
    } catch (e) {
      alert((e as Error).message)
    }
  }

  const eligibleMembers = (members.data ?? []).filter((m) => m.Training_Plan_ID !== null)

  return (
    <div className="page">
      <div className="toolbar">
        <Tabs
          tabs={[
            { key: 'trainers', label: 'Trainers', icon: 'dumbbell' },
            { key: 'assignments', label: 'Assignments', icon: 'users' },
          ]}
          value={tab}
          onChange={setTab}
        />
        <span className="grow" />
        <Button onClick={() => setInviting(true)}><Icon name="plus" size={15} /> Invite trainer</Button>
      </div>

      {tab === 'trainers' && (
        <>
          <Status loading={trainers.loading && !trainers.data} error={trainers.error} />
          {trainers.data && (
            <TableWrap>
              <thead><tr><th>Trainer</th><th>Specialization</th><th>Account</th><th>Clients</th><th>Weekly schedule</th><th></th></tr></thead>
              <tbody>
                {trainers.data.map((t) => (
                  <tr key={t.Trainer_ID}>
                    <td>
                      <div className="name">{t.First_Name} {t.Last_Name}</div>
                      <div className="sub">{t.Email} · {t.Phone_Number}</div>
                    </td>
                    <td>{t.Specialization}</td>
                    <td>{t.Status === 'active' ? <Badge tone="green">active</Badge> : <Badge tone="yellow">invited</Badge>}</td>
                    <td>{t.Current_Clients > 0 ? t.Current_Clients : <span className="muted">No current client</span>}</td>
                    <td className="muted">{t.Shifts ?? 'No shifts'}</td>
                    <td>
                      <div className="actions">
                        <Button variant="ghost" small onClick={() => setShiftsFor(t)}>Shifts</Button>
                        <Button variant="danger" small onClick={() => remove(t)}>Delete</Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {trainers.data.length === 0 && <tr><td colSpan={6} className="empty">No trainers yet</td></tr>}
              </tbody>
            </TableWrap>
          )}
        </>
      )}

      {tab === 'assignments' && (
        <>
          <Card>
            <form onSubmit={assign} className="toolbar">
              <b style={{ color: 'var(--maroon)' }}>Assign a trainer to a member</b>
              <select className={inputClass} style={{ width: 200 }} required value={trainerId} onChange={(e) => setTrainerId(e.target.value)}>
                <option value="">Trainer…</option>
                {trainers.data?.map((t) => (<option key={t.Trainer_ID} value={t.Trainer_ID}>{t.First_Name} {t.Last_Name}</option>))}
              </select>
              <select className={inputClass} style={{ width: 230 }} required value={memberId} onChange={(e) => setMemberId(e.target.value)} title="Only members with a training plan">
                <option value="">Member (with a training plan)…</option>
                {eligibleMembers.map((m) => (<option key={m.Member_ID} value={m.Member_ID}>{m.First_Name} {m.Last_Name}</option>))}
              </select>
              <Button type="submit">Assign</Button>
            </form>
            <FormError error={assignError} />
          </Card>
          <Status loading={assignments.loading && !assignments.data} error={assignments.error} />
          {assignments.data && (
            <TableWrap>
              <thead><tr><th>Trainer</th><th>Member</th><th>Period</th><th></th></tr></thead>
              <tbody>
                {assignments.data.map((a) => (
                  <tr key={a.Assignment_ID}>
                    <td className="name">{a.Trainer_Name}</td>
                    <td>{a.Member_Name}</td>
                    <td>{day(a.Start_Date)} → {a.End_Date ? day(a.End_Date) : <Badge tone="green">current</Badge>}</td>
                    <td><div className="actions">{!a.End_Date && <Button variant="ghost" small onClick={() => endAssignment(a)}>End</Button>}</div></td>
                  </tr>
                ))}
                {assignments.data.length === 0 && <tr><td colSpan={4} className="empty">No assignments yet</td></tr>}
              </tbody>
            </TableWrap>
          )}
        </>
      )}

      {inviting && <InviteModal onClose={() => setInviting(false)} onSaved={() => { setInviting(false); trainers.reload() }} />}
      {shiftsFor && <ShiftsModal trainer={shiftsFor} onClose={() => setShiftsFor(null)} onChanged={trainers.reload} />}
    </div>
  )
}

function InviteModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ first_name: '', last_name: '', specialization: '', phone_number: '', email: '' })
  const [error, setError] = useState('')
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  async function submit(e: FormEvent) {
    e.preventDefault()
    try {
      await api.post('/api/manager/trainers', f)
      onSaved()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <Modal title="Invite a trainer" onClose={onClose}>
      <form onSubmit={submit} className="form cols-2">
        <Field label="First name"><input className={inputClass} required value={f.first_name} onChange={set('first_name')} /></Field>
        <Field label="Last name"><input className={inputClass} required value={f.last_name} onChange={set('last_name')} /></Field>
        <Field label="Specialization"><input className={inputClass} required value={f.specialization} onChange={set('specialization')} /></Field>
        <Field label="Phone"><input className={inputClass} required value={f.phone_number} onChange={set('phone_number')} /></Field>
        <Field label="Email (the trainer activates the account with this)" className="span-2">
          <input className={inputClass} type="email" required value={f.email} onChange={set('email')} />
        </Field>
        <div className="span-2 form">
          <FormError error={error} />
          <div className="form-actions">
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit">Invite</Button>
          </div>
        </div>
      </form>
    </Modal>
  )
}

function ShiftsModal({ trainer, onClose, onChanged }: { trainer: TrainerRow; onClose: () => void; onChanged: () => void }) {
  const all = useApi<ShiftRow[]>('/api/manager/shifts')
  const mine = useApi<{ Shift_ID: number }[]>(`/api/manager/trainers/${trainer.Trainer_ID}/shifts`)
  const ids = new Set((mine.data ?? []).map((s) => s.Shift_ID))
  const [newShift, setNewShift] = useState({ day_of_week: 'Monday', start_time: '08:00', end_time: '16:00' })
  const [error, setError] = useState('')

  async function toggle(s: ShiftRow) {
    try {
      if (ids.has(s.Shift_ID)) await api.del(`/api/manager/trainers/${trainer.Trainer_ID}/shifts/${s.Shift_ID}`)
      else await api.post(`/api/manager/trainers/${trainer.Trainer_ID}/shifts`, { shift_id: s.Shift_ID })
      mine.reload()
      onChanged()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function createShift(e: FormEvent) {
    e.preventDefault()
    try {
      await api.post('/api/manager/shifts', newShift)
      all.reload()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <Modal title={`Shifts of ${trainer.First_Name} ${trainer.Last_Name}`} onClose={onClose}>
      <Status loading={all.loading} error={all.error} />
      <ul className="list" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {all.data?.map((s) => (
          <li key={s.Shift_ID}>
            <label className="list-row check">
              <input type="checkbox" checked={ids.has(s.Shift_ID)} onChange={() => toggle(s)} />
              <b>{s.Day_Of_Week}</b>
              <span className="muted">{s.Start_Time} – {s.End_Time}</span>
            </label>
          </li>
        ))}
      </ul>
      <div className="label-sm" style={{ marginTop: 14 }}>Create a new shift</div>
      <form onSubmit={createShift} className="toolbar">
        <select className={inputClass} style={{ width: 130 }} value={newShift.day_of_week} onChange={(e) => setNewShift({ ...newShift, day_of_week: e.target.value })}>
          {days.map((d) => (<option key={d}>{d}</option>))}
        </select>
        <input className={inputClass} style={{ width: 110 }} type="time" required value={newShift.start_time} onChange={(e) => setNewShift({ ...newShift, start_time: e.target.value })} />
        <input className={inputClass} style={{ width: 110 }} type="time" required value={newShift.end_time} onChange={(e) => setNewShift({ ...newShift, end_time: e.target.value })} />
        <Button type="submit" small>Add</Button>
      </form>
      <div style={{ marginTop: 8 }}><FormError error={error} /></div>
    </Modal>
  )
}

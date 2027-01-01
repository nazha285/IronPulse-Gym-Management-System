import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import { api } from '../../api'
import Icon from '../../components/Icon'
import { Badge, Button, Field, FormError, Modal, Status, TableWrap, inputClass } from '../../components/ui'
import { day, money } from '../../format'
import { useApi } from '../../hooks'
import type { MemberRow, PaymentMethodRow, PlansData, TrainerHistoryRow } from '../../types/api'

const views = [
  { key: 'all', label: 'All members' },
  { key: 'noTraining', label: 'No training plan' },
  { key: 'long', label: 'Plan of 12+ months' },
  { key: 'noRoom', label: 'Never used a room' },
]

export default function ManagerMembers() {
  const [params] = useSearchParams()
  const [view, setView] = useState('all')
  const [search, setSearch] = useState(params.get('q') ?? '')
  const [editing, setEditing] = useState<MemberRow | null>(null)
  const [history, setHistory] = useState<MemberRow | null>(null)
  const members = useApi<MemberRow[]>(`/api/manager/members?view=${view}`)

  const rows = (members.data ?? []).filter((m) => `${m.First_Name} ${m.Last_Name} ${m.Email}`.toLowerCase().includes(search.toLowerCase()))

  async function remove(m: MemberRow) {
    if (!confirm(`Delete ${m.First_Name} ${m.Last_Name}? Members who already have payments, room visits or trainer history cannot be deleted.`)) return
    try {
      await api.del(`/api/manager/members/${m.Member_ID}`)
      members.reload()
    } catch (e) {
      alert((e as Error).message)
    }
  }

  return (
    <div className="page">
      <div className="toolbar">
        <label className="search">
          <Icon name="search" size={16} />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or email..." />
        </label>
        {views.map((v) => (
          <Button key={v.key} variant={view === v.key ? 'primary' : 'ghost'} small onClick={() => setView(v.key)}>
            {v.label}
          </Button>
        ))}
        <span className="grow" />
        <span className="count">{rows.length} members shown</span>
      </div>

      <Status loading={members.loading && !members.data} error={members.error} />

      {members.data && (
        <TableWrap>
          <thead>
            <tr>
              <th>Member</th>
              <th>Membership</th>
              <th>Training plan</th>
              <th>Current trainers</th>
              <th>Paid</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => (
              <tr key={m.Member_ID}>
                <td>
                  <div className="name">{m.First_Name} {m.Last_Name}</div>
                  <div className="sub">{m.Email} · {m.Phone_Number}</div>
                </td>
                <td>
                  <div>{m.Membership_Plan} ({m.Duration_Months} mo)</div>
                  <div className="sub">{day(m.Membership_Start_Date)} → {day(m.Membership_End_Date)}</div>
                </td>
                <td>{m.Training_Plan ? <Badge tone="purple">{m.Training_Plan}</Badge> : <span className="muted">None</span>}</td>
                <td>{m.Current_Trainers ?? <span className="muted">None</span>}</td>
                <td className="num">{money(m.Total_Paid)}</td>
                <td>
                  <div className="actions">
                    <Button variant="ghost" small onClick={() => setHistory(m)}>Trainers</Button>
                    <Button variant="ghost" small onClick={() => setEditing(m)}>Edit</Button>
                    <Button variant="danger" small onClick={() => remove(m)}>Delete</Button>
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={6} className="empty">No members found</td></tr>
            )}
          </tbody>
        </TableWrap>
      )}

      {editing && (
        <EditMember member={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); members.reload() }} />
      )}
      {history && <HistoryModal member={history} onClose={() => setHistory(null)} />}
    </div>
  )
}

function EditMember({ member, onClose, onSaved }: { member: MemberRow; onClose: () => void; onSaved: () => void }) {
  const plans = useApi<PlansData>('/api/manager/plans')
  const methods = useApi<PaymentMethodRow[]>('/api/manager/payment-methods')
  const [f, setF] = useState({
    first_name: member.First_Name,
    last_name: member.Last_Name,
    phone_number: member.Phone_Number,
    membership_plan_id: member.Membership_Plan_ID,
    training_plan_id: member.Training_Plan_ID as number | null,
    payment_method_id: member.Payment_Method_ID,
  })
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    try {
      await api.put(`/api/manager/members/${member.Member_ID}`, f)
      onSaved()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <Modal title="Edit member" onClose={onClose}>
      <form onSubmit={submit} className="form cols-2">
        <Field label="First name">
          <input className={inputClass} required value={f.first_name} onChange={(e) => setF({ ...f, first_name: e.target.value })} />
        </Field>
        <Field label="Last name">
          <input className={inputClass} required value={f.last_name} onChange={(e) => setF({ ...f, last_name: e.target.value })} />
        </Field>
        <Field label="Phone" className="span-2">
          <input className={inputClass} required value={f.phone_number} onChange={(e) => setF({ ...f, phone_number: e.target.value })} />
        </Field>
        <Field label="Membership plan" className="span-2">
          <select className={inputClass} value={f.membership_plan_id} onChange={(e) => setF({ ...f, membership_plan_id: Number(e.target.value) })}>
            {plans.data?.membership_plans.map((p) => (
              <option key={p.Membership_Plan_ID} value={p.Membership_Plan_ID}>{p.Plan_Name} ({p.Duration_Months} mo) — {money(p.Price)}</option>
            ))}
          </select>
        </Field>
        <Field label="Training plan" className="span-2">
          <select className={inputClass} value={f.training_plan_id ?? ''} onChange={(e) => setF({ ...f, training_plan_id: e.target.value ? Number(e.target.value) : null })}>
            <option value="">None (current trainers will be ended)</option>
            {plans.data?.training_plans.map((p) => (
              <option key={p.Training_Plan_ID} value={p.Training_Plan_ID}>{p.Plan_Name} — {money(p.Price)}</option>
            ))}
          </select>
        </Field>
        <Field label="Payment method" className="span-2">
          <select className={inputClass} value={f.payment_method_id} onChange={(e) => setF({ ...f, payment_method_id: Number(e.target.value) })}>
            {methods.data?.filter((m) => m.Accepted).map((m) => (
              <option key={m.Payment_Method_ID} value={m.Payment_Method_ID}>{m.Method_Name}</option>
            ))}
          </select>
        </Field>
        <div className="span-2 form">
          <FormError error={error} />
          <div className="form-actions">
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit">Save</Button>
          </div>
        </div>
      </form>
    </Modal>
  )
}

function HistoryModal({ member, onClose }: { member: MemberRow; onClose: () => void }) {
  const h = useApi<TrainerHistoryRow[]>(`/api/manager/members/${member.Member_ID}/trainer-history`)
  return (
    <Modal title={`Trainers of ${member.First_Name} ${member.Last_Name}`} onClose={onClose}>
      <Status loading={h.loading} error={h.error} />
      {h.data && h.data.length === 0 && <p className="muted">No trainer has been assigned yet.</p>}
      <ul className="list" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {h.data?.map((a) => (
          <li key={a.Assignment_ID} className="list-row">
            <b>{a.Trainer_Name}</b>
            <span className="muted">{day(a.Start_Date)} → {a.End_Date ? day(a.End_Date) : <Badge tone="green">current</Badge>}</span>
          </li>
        ))}
      </ul>
    </Modal>
  )
}

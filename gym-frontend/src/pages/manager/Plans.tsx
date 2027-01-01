import { useState, type FormEvent } from 'react'
import { api } from '../../api'
import Icon from '../../components/Icon'
import { Button, Field, FormError, Modal, Status, TableWrap, inputClass } from '../../components/ui'
import { money } from '../../format'
import { useApi } from '../../hooks'
import type { MembershipPlanRow, PlansData, TrainingPlanRow } from '../../types/api'

type ModalState =
  | { kind: 'membership'; item: MembershipPlanRow | null }
  | { kind: 'training'; item: TrainingPlanRow | null }
  | null

export default function ManagerPlans() {
  const plans = useApi<PlansData>('/api/manager/plans')
  const [modal, setModal] = useState<ModalState>(null)

  async function remove(kind: 'membership' | 'training', id: number) {
    if (!confirm('Delete this plan?')) return
    try {
      await api.del(`/api/manager/plans/${kind}/${id}`)
      plans.reload()
    } catch (e) {
      alert((e as Error).message)
    }
  }

  const done = () => {
    setModal(null)
    plans.reload()
  }

  return (
    <div className="page">
      <Status loading={plans.loading && !plans.data} error={plans.error} />
      {plans.data && (
        <div className="split even">
          <div className="col">
            <div className="toolbar">
              <div className="title-sm" style={{ margin: 0 }}><Icon name="card" size={17} /> Membership plans</div>
              <span className="grow" />
              <Button small onClick={() => setModal({ kind: 'membership', item: null })}><Icon name="plus" size={14} /> Add</Button>
            </div>
            <TableWrap>
              <thead><tr><th>Plan</th><th>Duration</th><th>Price</th><th>Members</th><th></th></tr></thead>
              <tbody>
                {plans.data.membership_plans.map((p) => (
                  <tr key={p.Membership_Plan_ID}>
                    <td className="name">{p.Plan_Name}</td>
                    <td>{p.Duration_Months} {p.Duration_Months === 1 ? "month" : "months"}</td>
                    <td className="num">{money(p.Price)}</td>
                    <td>{p.Subscribers}</td>
                    <td>
                      <div className="actions">
                        <Button variant="ghost" small onClick={() => setModal({ kind: 'membership', item: p })}>Edit</Button>
                        <Button variant="danger" small onClick={() => remove('membership', p.Membership_Plan_ID)}>Delete</Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {plans.data.membership_plans.length === 0 && <tr><td colSpan={5} className="empty">No membership plans yet</td></tr>}
              </tbody>
            </TableWrap>
          </div>

          <div className="col">
            <div className="toolbar">
              <div className="title-sm" style={{ margin: 0 }}><Icon name="dumbbell" size={17} /> Training plans</div>
              <span className="grow" />
              <Button small onClick={() => setModal({ kind: 'training', item: null })}><Icon name="plus" size={14} /> Add</Button>
            </div>
            <TableWrap>
              <thead><tr><th>Plan</th><th>Description</th><th>Price</th><th>Members</th><th></th></tr></thead>
              <tbody>
                {plans.data.training_plans.map((p) => (
                  <tr key={p.Training_Plan_ID}>
                    <td className="name">{p.Plan_Name}</td>
                    <td className="muted">{p.Description}</td>
                    <td className="num">{money(p.Price)}</td>
                    <td>{p.Subscribers}</td>
                    <td>
                      <div className="actions">
                        <Button variant="ghost" small onClick={() => setModal({ kind: 'training', item: p })}>Edit</Button>
                        <Button variant="danger" small onClick={() => remove('training', p.Training_Plan_ID)}>Delete</Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {plans.data.training_plans.length === 0 && <tr><td colSpan={5} className="empty">No training plans yet</td></tr>}
              </tbody>
            </TableWrap>
          </div>
        </div>
      )}

      {modal?.kind === 'membership' && <MembershipModal item={modal.item} onClose={() => setModal(null)} onSaved={done} />}
      {modal?.kind === 'training' && <TrainingModal item={modal.item} onClose={() => setModal(null)} onSaved={done} />}
    </div>
  )
}

function MembershipModal({ item, onClose, onSaved }: { item: MembershipPlanRow | null; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ plan_name: item?.Plan_Name ?? '', duration_months: item?.Duration_Months ?? 1, price: item?.Price ?? 0 })
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    try {
      if (item) await api.put(`/api/manager/plans/membership/${item.Membership_Plan_ID}`, f)
      else await api.post('/api/manager/plans/membership', f)
      onSaved()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <Modal title={item ? 'Edit membership plan' : 'New membership plan'} onClose={onClose}>
      <form onSubmit={submit} className="form cols-2">
        <Field label="Plan name" className="span-2">
          <input className={inputClass} required value={f.plan_name} onChange={(e) => setF({ ...f, plan_name: e.target.value })} />
        </Field>
        <Field label="Duration (months)">
          <input className={inputClass} type="number" min={1} required value={f.duration_months} onChange={(e) => setF({ ...f, duration_months: Number(e.target.value) })} />
        </Field>
        <Field label="Price">
          <input className={inputClass} type="number" min={0} step="0.01" required value={f.price} onChange={(e) => setF({ ...f, price: Number(e.target.value) })} />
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

function TrainingModal({ item, onClose, onSaved }: { item: TrainingPlanRow | null; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ plan_name: item?.Plan_Name ?? '', price: item?.Price ?? 0, description: item?.Description ?? '' })
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    try {
      if (item) await api.put(`/api/manager/plans/training/${item.Training_Plan_ID}`, f)
      else await api.post('/api/manager/plans/training', f)
      onSaved()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <Modal title={item ? 'Edit training plan' : 'New training plan'} onClose={onClose}>
      <form onSubmit={submit} className="form">
        <Field label="Plan name">
          <input className={inputClass} required value={f.plan_name} onChange={(e) => setF({ ...f, plan_name: e.target.value })} />
        </Field>
        <Field label="Price">
          <input className={inputClass} type="number" min={0} step="0.01" required value={f.price} onChange={(e) => setF({ ...f, price: Number(e.target.value) })} />
        </Field>
        <Field label="Description">
          <textarea className={inputClass} rows={3} required value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        </Field>
        <FormError error={error} />
        <div className="form-actions">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit">Save</Button>
        </div>
      </form>
    </Modal>
  )
}

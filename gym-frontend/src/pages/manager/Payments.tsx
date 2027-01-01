import { useState, type FormEvent } from 'react'
import { api } from '../../api'
import Icon from '../../components/Icon'
import { Badge, Button, Card, Field, FormError, Modal, Notice, Status, TableWrap, inputClass } from '../../components/ui'
import { day, money, todayStr } from '../../format'
import { useApi } from '../../hooks'
import type { MemberRow, PaymentMethodRow, PaymentRow, PaymentTotalRow } from '../../types/api'

export default function ManagerPayments() {
  const payments = useApi<PaymentRow[]>('/api/manager/payments')
  const totals = useApi<PaymentTotalRow[]>('/api/manager/payment-totals')
  const methods = useApi<PaymentMethodRow[]>('/api/manager/payment-methods')
  const [recording, setRecording] = useState(false)

  async function toggleMethod(m: PaymentMethodRow) {
    try {
      if (m.Accepted) await api.del(`/api/manager/payment-methods/${m.Payment_Method_ID}`)
      else await api.post(`/api/manager/payment-methods/${m.Payment_Method_ID}`)
      methods.reload()
    } catch (e) {
      alert((e as Error).message)
    }
  }

  return (
    <div className="page">
      <Card>
        <div className="toolbar">
          <b style={{ color: 'var(--maroon)' }}>Accepted payment methods</b>
          <div className="chips">
            {methods.data?.map((m) => (
              <button key={m.Payment_Method_ID} onClick={() => toggleMethod(m)} className={`method-chip ${m.Accepted ? 'on' : ''}`}>
                {m.Accepted ? '✓ ' : ''}{m.Method_Name}
              </button>
            ))}
          </div>
          <span className="small muted">Click a method to start or stop accepting it.</span>
          <span className="grow" />
          <Button onClick={() => setRecording(true)}>
            <Icon name="plus" size={15} /> Record payment
          </Button>
        </div>
        <Status loading={methods.loading && !methods.data} error={methods.error} />
      </Card>

      <div className="split wide">
        <div className="col">
          <div className="title-sm"><Icon name="dollar" size={17} /> Payment history</div>
          <Status loading={payments.loading && !payments.data} error={payments.error} />
          {payments.data && (
            <TableWrap>
              <thead><tr><th>Date</th><th>Member</th><th>Method</th><th>Amount</th></tr></thead>
              <tbody>
                {payments.data.map((p) => (
                  <tr key={p.Payment_ID}>
                    <td>{day(p.Payment_Date)}</td>
                    <td className="name">{p.First_Name} {p.Last_Name}</td>
                    <td><Badge tone="gray">{p.Method_Name}</Badge></td>
                    <td className="num">{money(p.Amount)}</td>
                  </tr>
                ))}
                {payments.data.length === 0 && <tr><td colSpan={4} className="empty">No payments yet</td></tr>}
              </tbody>
            </TableWrap>
          )}
        </div>
        <div className="col">
          <div className="title-sm"><Icon name="users" size={17} /> Total paid per member</div>
          <Status loading={totals.loading && !totals.data} error={totals.error} />
          {totals.data && (
            <TableWrap>
              <thead><tr><th>Member</th><th>Total paid</th></tr></thead>
              <tbody>
                {totals.data.map((t) => (
                  <tr key={t.Member_ID}>
                    <td>{t.First_Name} {t.Last_Name}</td>
                    <td className="num">{money(t.Total)}</td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          )}
        </div>
      </div>

      {recording && (
        <RecordModal
          methods={(methods.data ?? []).filter((m) => m.Accepted)}
          onClose={() => setRecording(false)}
          onSaved={() => { setRecording(false); payments.reload(); totals.reload() }}
        />
      )}
    </div>
  )
}

function RecordModal({ methods, onClose, onSaved }: { methods: PaymentMethodRow[]; onClose: () => void; onSaved: () => void }) {
  const members = useApi<MemberRow[]>('/api/manager/members')
  const [memberId, setMemberId] = useState('')
  const [amount, setAmount] = useState('')
  const [methodId, setMethodId] = useState('')
  const [date, setDate] = useState(todayStr())
  const [error, setError] = useState('')
  const [discountPercent, setDiscountPercent] = useState(0)
  const [discountedAmount, setDiscountedAmount] = useState<number | null>(null)

  async function chooseMember(id: string) {
    setMemberId(id)
    if (!id) { setDiscountPercent(0); setDiscountedAmount(null); setAmount(''); return }
    const m = members.data?.find((x) => x.Member_ID === Number(id))
    if (m) setMethodId(String(m.Payment_Method_ID))
    try {
      const s = await api.get<{ amount: number; discount_percent: number; after_discount: number }>(`/api/manager/members/${id}/suggested-amount`)
      setAmount(String(s.amount)); setDiscountPercent(s.discount_percent); setDiscountedAmount(s.discount_percent ? s.after_discount : null)
    } catch {
      /* the amount stays empty */
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    try {
      await api.post('/api/manager/payments', { member_id: Number(memberId), amount: Number(amount), payment_method_id: Number(methodId), payment_date: date })
      onSaved()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <Modal title="Record a payment" onClose={onClose}>
      <form onSubmit={submit} className="form cols-2">
        <Field label="Member" className="span-2">
          <select className={inputClass} required value={memberId} onChange={(e) => chooseMember(e.target.value)}>
            <option value="">Choose…</option>
            {members.data?.map((m) => (<option key={m.Member_ID} value={m.Member_ID}>{m.First_Name} {m.Last_Name}</option>))}
          </select>
        </Field>
        <Field label="Amount before reward discount">
          <input className={inputClass} type="number" min={0.01} step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field label="Date">
          <input className={inputClass} type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        {discountPercent > 0 && (
          <div className="span-2">
            <Notice tone="ok">This member has an earned {discountPercent}% discount. The system will charge {discountedAmount === null ? 'the discounted amount' : money(discountedAmount)} and mark the reward as used.</Notice>
          </div>
        )}
        <Field label="Payment method" className="span-2">
          <select className={inputClass} required value={methodId} onChange={(e) => setMethodId(e.target.value)}>
            <option value="">Choose…</option>
            {methods.map((m) => (<option key={m.Payment_Method_ID} value={m.Payment_Method_ID}>{m.Method_Name}</option>))}
          </select>
        </Field>
        <div className="span-2 form">
          <FormError error={error} />
          <div className="form-actions">
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit">Save payment</Button>
          </div>
        </div>
      </form>
    </Modal>
  )
}

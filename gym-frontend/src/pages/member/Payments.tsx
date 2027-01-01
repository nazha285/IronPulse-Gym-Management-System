import Icon from '../../components/Icon'
import { Badge, Status, TableWrap } from '../../components/ui'
import { day, money } from '../../format'
import { useApi } from '../../hooks'
import type { MyPaymentRow } from '../../types/api'

export default function MemberPayments() {
  const payments = useApi<MyPaymentRow[]>('/api/member/payments')
  const total = (payments.data ?? []).reduce((sum, p) => sum + Number(p.Amount), 0)

  return (
    <div className="page">
      <div className="toolbar">
        <div className="title-sm" style={{ margin: 0 }}><Icon name="dollar" size={17} /> My payments</div>
        <span className="grow" />
        {payments.data && <span className="count">{payments.data.length} payments · {money(total)} in total</span>}
      </div>
      <Status loading={payments.loading && !payments.data} error={payments.error} />
      {payments.data && (
        <TableWrap>
          <thead><tr><th>Date</th><th>Method</th><th>Amount</th></tr></thead>
          <tbody>
            {payments.data.map((p) => (
              <tr key={p.Payment_ID}>
                <td>{day(p.Payment_Date)}</td>
                <td><Badge tone="gray">{p.Method_Name}</Badge></td>
                <td className="num">{money(p.Amount)}</td>
              </tr>
            ))}
            {payments.data.length === 0 && <tr><td colSpan={3} className="empty">No payments recorded yet</td></tr>}
          </tbody>
        </TableWrap>
      )}
    </div>
  )
}

import { Badge, Status, TableWrap, Tabs } from '../../components/ui'
import { day } from '../../format'
import { useApi } from '../../hooks'
import type { TrainerMemberRow } from '../../types/api'
import { useState } from 'react'

function MembersTable({ rows, empty }: { rows: TrainerMemberRow[]; empty: string }) {
  return (
    <TableWrap>
      <thead><tr><th>Member</th><th>Contact</th><th>Training plan</th><th>Period</th></tr></thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.Assignment_ID}>
            <td className="name">{r.First_Name} {r.Last_Name}</td>
            <td><div>{r.Email}</div><div className="sub">{r.Phone_Number}</div></td>
            <td>{r.Training_Plan ? <Badge tone="purple">{r.Training_Plan}</Badge> : <span className="muted">None</span>}</td>
            <td>{day(r.Start_Date)} → {r.End_Date ? day(r.End_Date) : <Badge tone="green">current</Badge>}</td>
          </tr>
        ))}
        {rows.length === 0 && <tr><td colSpan={4} className="empty">{empty}</td></tr>}
      </tbody>
    </TableWrap>
  )
}

export default function TrainerMembers() {
  const members = useApi<TrainerMemberRow[]>('/api/trainer/members')
  const [tab, setTab] = useState<'current' | 'past'>('current')
  const current = members.data?.filter((m) => m.Is_Current) ?? []
  const past = members.data?.filter((m) => !m.Is_Current) ?? []

  return (
    <div className="page">
      <Tabs
        tabs={[
          { key: 'current', label: `Current clients (${current.length})`, icon: 'users' },
          { key: 'past', label: `Past clients (${past.length})`, icon: 'clock' },
        ]}
        value={tab}
        onChange={setTab}
      />
      <Status loading={members.loading && !members.data} error={members.error} />
      {members.data && (tab === 'current' ? <MembersTable rows={current} empty="No current clients" /> : <MembersTable rows={past} empty="No past clients" />)}
    </div>
  )
}

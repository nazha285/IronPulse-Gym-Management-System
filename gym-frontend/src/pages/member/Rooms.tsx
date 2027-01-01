import { useState } from 'react'
import { api } from '../../api'
import Icon from '../../components/Icon'
import { Badge, Button, Card, CardHead, InfoBox, Notice, Status } from '../../components/ui'
import { when } from '../../format'
import { useApi } from '../../hooks'
import type { RoomRow, VisitRow } from '../../types/api'

export default function MemberRooms() {
  const rooms = useApi<RoomRow[]>('/api/member/rooms')
  const visits = useApi<VisitRow[]>('/api/member/visits')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function checkIn(r: RoomRow) {
    setError('')
    setNotice('')
    try {
      await api.post('/api/member/check-in', { room_id: r.Room_ID })
      setNotice(`Checked in to ${r.Room_Name}`)
      visits.reload()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function checkOut() {
    setError('')
    setNotice('')
    try {
      await api.post('/api/member/check-out', {})
      setNotice('You have checked out successfully.')
      visits.reload()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <div className="page">
      <InfoBox>
        <b>Two ways to check in.</b> Check in here when you are already inside the gym. At the front desk, staff can scan the QR code on your membership card instead (Home, Digital membership card). Both record the same visit and run the same checks: membership, access hours and room capacity.
      </InfoBox>
      <Status loading={rooms.loading && !rooms.data} error={rooms.error} />
      {error && <Notice tone="err" onClose={() => setError('')}>{error}</Notice>}
      {notice && <Notice tone="ok" onClose={() => setNotice('')}>{notice}</Notice>}

      <div className="split">
        <div className="room-grid">
          {rooms.data?.map((r) => (
            <div key={r.Room_ID} className="room-card">
              <div className="row-between">
                <div><h3>{r.Room_Name}</h3><small className="muted">Capacity {r.Capacity}</small></div>
                <Button small onClick={() => checkIn(r)}><Icon name="check" size={14} /> Check in</Button>
              </div>
              {r.equipment.length > 0 ? (
                <ul>
                  {r.equipment.map((e) => (
                    <li key={e.Equipment_ID}>
                      <span>{e.Equipment_Name} <span className="muted">({e.Category})</span></span>
                      <Badge tone={e.Maintenance_Status === 'Under Repair' ? 'red' : 'green'}>{e.Maintenance_Status}</Badge>
                    </li>
                  ))}
                </ul>
              ) : <p className="muted small" style={{ marginTop: 8 }}>No equipment</p>}
            </div>
          ))}
        </div>

        <Card>
          <CardHead icon="clock" title="My recent visits">
            {visits.data?.some((v) => v.Exit_DateTime === null) && (
              <Button small className="card-link" onClick={checkOut} style={{ marginLeft: 'auto' }}>Check out</Button>
            )}
          </CardHead>
          <Status loading={visits.loading && !visits.data} error={visits.error} />
          <div className="card-body rows">
            {visits.data && visits.data.length === 0 && <p className="muted">No visits yet</p>}
            {visits.data?.map((v) => (
              <div className="row-between" key={v.Access_ID}>
                <div><b>{v.Room_Name}</b><small>{when(v.Access_DateTime)}{v.Exit_DateTime ? ` · Left ${when(v.Exit_DateTime)}` : ''}</small></div>
                {!v.Exit_DateTime && <Badge tone="green">Still inside</Badge>}
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  )
}

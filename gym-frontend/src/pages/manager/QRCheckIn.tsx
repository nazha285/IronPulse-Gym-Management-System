import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { api } from '../../api'
import Icon from '../../components/Icon'
import QRScanner from '../../components/QRScanner'
import { Badge, Button, Card, CardHead, Field, InfoBox, Status, Tabs, inputClass } from '../../components/ui'
import { day } from '../../format'
import { useApi } from '../../hooks'
import type { RoomRow } from '../../types/api'

type Found = { Member_ID: number; First_Name: string; Last_Name: string; Email: string; QR_Token: string; Membership_End_Date: string | null }

export default function ManagerQRCheckIn() {
  const rooms = useApi<RoomRow[]>('/api/manager/rooms')
  const [mode, setMode] = useState<'find' | 'camera'>('find')
  const [search, setSearch] = useState('')
  const [found, setFound] = useState<Found[]>([])
  const [picked, setPicked] = useState<Found | null>(null)
  const [token, setToken] = useState('')
  const [roomId, setRoomId] = useState('')
  const [result, setResult] = useState('')
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const detected = useCallback((value: string) => { setToken(value); setPicked(null) }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      api.get<Found[]>(`/api/manager/member-lookup?q=${encodeURIComponent(search)}`).then(setFound).catch(() => setFound([]))
    }, 250)
    return () => window.clearTimeout(timer)
  }, [search])

  function pick(m: Found) {
    setPicked(m)
    setToken(m.QR_Token)
    setResult('')
  }

  async function checkIn(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setResult('')
    try {
      const data = await api.post<{ ok: boolean; points_awarded: number }>('/api/manager/qr-check-in', { qr_token: token.trim(), room_id: Number(roomId) })
      setFailed(false)
      setResult(`${picked ? `${picked.First_Name} ${picked.Last_Name} checked in. ` : 'Check-in successful. '}${data.points_awarded} reward points added.`)
      setToken('')
      setPicked(null)
    } catch (err) {
      setFailed(true)
      setResult((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page">
      <InfoBox>
        <b>Front-desk check-in.</b> Find the member or scan their QR pass, choose the room and confirm. Members who are already inside can also check themselves in from their own Rooms page. Both ways use the same rules and record the same visit.
      </InfoBox>
      <Status loading={rooms.loading && !rooms.data} error={rooms.error} />
      <div className="split even">
        <Card>
          <CardHead icon="scan" title="Identify the member" />
          <Tabs
            tabs={[
              { key: 'find', label: 'Find member', icon: 'search' },
              { key: 'camera', label: 'Scan with camera', icon: 'camera' },
            ]}
            value={mode}
            onChange={setMode}
          />
          <div className="card-body" style={{ marginTop: 10 }}>
            {mode === 'find' ? (
              <>
                <label className="search" style={{ width: '100%', boxShadow: 'none' }}>
                  <Icon name="search" size={16} />
                  <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Type a name or email…" />
                </label>
                <div className="list" style={{ marginTop: 8 }}>
                  {found.map((m) => (
                    <button key={m.Member_ID} type="button" className={`list-row pick ${picked?.Member_ID === m.Member_ID ? 'on' : ''}`} onClick={() => pick(m)}>
                      <span className="person">
                        <span className="avatar">{m.First_Name[0]}{m.Last_Name[0]}</span>
                        <span className="meta"><b>{m.First_Name} {m.Last_Name}</b><small style={{ color: 'var(--ink-soft)' }}>{m.Email}</small></span>
                      </span>
                      {picked?.Member_ID === m.Member_ID ? <Badge tone="green">Selected</Badge> : <span className="small muted">valid until {day(m.Membership_End_Date)}</span>}
                    </button>
                  ))}
                  {found.length === 0 && <p className="muted">No members match.</p>}
                </div>
              </>
            ) : (
              <QRScanner onDetected={detected} />
            )}
          </div>
        </Card>

        <Card>
          <CardHead icon="shield" title="Verify membership" />
          <div className="card-body">
            <form onSubmit={checkIn} className="form">
              <Field label="Member">
                <input className={inputClass} value={picked ? `${picked.First_Name} ${picked.Last_Name}` : token} onChange={(e) => { setToken(e.target.value); setPicked(null) }} placeholder="Pick a member, scan, or paste a QR token" required />
              </Field>
              <Field label="Room">
                <select className={inputClass} value={roomId} onChange={(e) => setRoomId(e.target.value)} required>
                  <option value="">Choose a room</option>
                  {rooms.data?.map((r) => (<option key={r.Room_ID} value={r.Room_ID}>{r.Room_Name} · capacity {r.Capacity}</option>))}
                </select>
              </Field>
              <Button type="submit" disabled={busy || !token || !roomId}>
                <Icon name="check" size={15} /> {busy ? 'Verifying…' : 'Confirm check-in'}
              </Button>
            </form>
            {result && <div className={`checkin-result ${failed ? 'err' : ''}`} style={{ marginTop: 10 }}>{result}</div>}
            <p className="helper">The system checks membership validity, gender-specific access hours, gym ownership, room capacity and duplicate active visits before recording attendance.</p>
          </div>
        </Card>
      </div>
    </div>
  )
}

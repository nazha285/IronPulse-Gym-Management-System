import { useState } from 'react'
import { api } from '../../api'
import heroImage from '../../assets/ironpulse-hero.png'
import Icon from '../../components/Icon'
import { Badge, Button, Card, CardHead, Notice, Status } from '../../components/ui'
import { useApi } from '../../hooks'
import type { ShiftRow, TrainerProfile } from '../../types/api'

type Performance = {
  rating: { Average_Rating: number | null; Rating_Count: number }
  completed_sessions: number
  upcoming: { Booking_ID: number; Booking_Date: string; Start_Time: string; End_Time: string; Booking_Type: string; Status: string; Member_Name: string; Phone_Number: string }[]
}

export default function TrainerSchedule() {
  const profile = useApi<TrainerProfile>('/api/trainer/profile')
  const shifts = useApi<ShiftRow[]>('/api/trainer/schedule')
  const performance = useApi<Performance>('/api/trainer/performance')
  const [notice, setNotice] = useState('')

  async function complete(id: number) {
    try {
      await api.put(`/api/trainer/bookings/${id}/complete`, {})
      setNotice('Session marked as completed.')
      performance.reload()
    } catch (e) {
      setNotice((e as Error).message)
    }
  }

  const p = performance.data
  return (
    <div className="page">
      <Status loading={(profile.loading || shifts.loading || performance.loading) && !p} error={profile.error || shifts.error || performance.error} />
      {notice && <Notice tone="ok" onClose={() => setNotice('')}>{notice}</Notice>}

      <div className="member-grid" style={{ gridTemplateRows: 'minmax(0, 1.1fr) minmax(0, .5fr) minmax(0, 2fr)' }}>
        <section className="hero trainer">
          <div className="hero-copy">
            <h2>Let&apos;s make <em>it count!</em></h2>
            <p>{profile.data ? `Welcome back, Coach ${profile.data.First_Name}. Your clients are counting on you.` : 'Your coaching day at a glance.'}</p>
          </div>
          <div className="hero-photo" style={{ backgroundImage: `url(${heroImage})` }} />
        </section>

        <section className="metrics">
          <div className="metric pink"><span className="ico"><Icon name="calendarCheck" size={20} /></span><div className="txt"><small>Completed sessions</small><b>{p?.completed_sessions ?? 0}</b></div></div>
          <div className="metric yellow"><span className="ico"><Icon name="star" size={20} /></span><div className="txt"><small>Average rating</small><b>★ {p?.rating.Average_Rating || '—'}</b><p>{p?.rating.Rating_Count ?? 0} member reviews</p></div></div>
          <div className="metric green"><span className="ico"><Icon name="clock" size={20} /></span><div className="txt"><small>Upcoming</small><b>{p?.upcoming.length ?? 0}</b><p>Booked sessions</p></div></div>
        </section>

        <div style={{ gridColumn: '1 / 13', minHeight: 0 }} className="split">
          <Card>
            <CardHead icon="calendar" title="Upcoming sessions">
              <span style={{ marginLeft: 'auto' }}><Badge tone="green">{p?.upcoming.length || 0} scheduled</Badge></span>
            </CardHead>
            <div className="card-body">
              {p?.upcoming.map((b) => (
                <div className="session-row" key={b.Booking_ID}>
                  <div className="time"><b>{b.Start_Time}</b><small>{b.End_Time}</small></div>
                  <div className="line" />
                  <div className="info"><b>{b.Member_Name}</b><small>{b.Booking_Type} · {b.Booking_Date}</small><small>{b.Phone_Number}</small></div>
                  <Button variant="ghost" small onClick={() => complete(b.Booking_ID)}><Icon name="check" size={13} /> Complete</Button>
                </div>
              ))}
              {!p?.upcoming.length && <p className="muted">No upcoming sessions. Enjoy the breathing room or check your member list.</p>}
            </div>
          </Card>
          <Card>
            <CardHead icon="clock" title="Weekly schedule" />
            <div className="card-body rows">
              {shifts.data?.map((s) => (<div className="shift" key={s.Shift_ID}><b>{s.Day_Of_Week.slice(0, 3)}</b><span>{s.Start_Time} – {s.End_Time}</span></div>))}
              {!shifts.data?.length && <p className="muted">Your manager hasn&apos;t assigned any shifts yet.</p>}
            </div>
            <div className="profile-strip">
              <span className="avatar">{profile.data?.First_Name[0] || 'C'}</span>
              <div><b>{profile.data ? `${profile.data.First_Name} ${profile.data.Last_Name}` : 'Your profile'}</b><small>{profile.data?.Specialization || 'Trainer'} · {profile.data?.Gym_Name}</small></div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}

import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { api } from '../../api'
import Icon, { type IconName } from '../../components/Icon'
import { Button, Card, CardHead, Status, Tabs } from '../../components/ui'
import { dateStr, money } from '../../format'
import { useApi } from '../../hooks'
import heroImage from '../../assets/ironpulse-hero.png'

type MainData = {
  gym: { Name: string; Location: string } | null
  stats: { members: number; trainers: number; rooms: number; revenue: number; members_without_training_plan: number; equipment_under_repair: number; trainers_without_clients: number; members_never_used_a_room: number }
  revenue_by_month: { month: string; total: number }[]
  top_members: { Member_ID: number; Name: string; Total: number }[]
}
type Insights = {
  occupancy: { Room_ID: number; Room_Name: string; Capacity: number; Inside: number }[]
  inside: number
  capacity: number
  occupancy_percent: number
  inactive_members: { Member_ID: number; First_Name: string; Last_Name: string; Email: string; Phone_Number: string; Last_Visit: string | null }[]
  due_members: { Member_ID: number; First_Name: string; Last_Name: string; Email: string; Phone_Number: string; Due_Date: string; Days_Left: number }[]
  hourly_visits: { Hour: number; Visits: number }[]
  best_hour: { Hour: number; Visits: number } | null
  access_slots: { Slot_ID: number; Day_Of_Week: string; Access_Group: string; Start_Time: string; End_Time: string; Is_Active: number }[]
  staffing: { Shift_ID: number; Day_Of_Week: string; Start_Time: string; End_Time: string; Trainers: number }[]
  plans: { Plan_Name: string; Members: number }[]
}
type Overview = {
  checkins_today: number
  trend: { Day: string; Visits: number }[]
  membership: { active: number; expiring: number; expired: number }
  points_awarded: number
  reward_leader: { Name: string; Points: number } | null
  discounts: { available: number; applied: number }
  active_trainers: number
  upcoming: { Booking_Date: string; Start_Time: string; End_Time: string; Booking_Type: string; Booked: number }[]
  class_seats: number
}

type Tab = 'overview' | 'insights' | 'operations'
const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const planPalette = ['#c4553f', '#b55b9d', '#7c9bd4', '#e0a53a', '#5dba9a']

function LineChart({ rows }: { rows: { Hour: number; Visits: number }[] }) {
  const vals = Array.from({ length: 15 }, (_, i) => Number(rows.find((r) => Number(r.Hour) === i + 7)?.Visits || 0))
  const max = Math.max(1, ...vals)
  const pts = vals.map((v, i) => `${18 + i * 26.5},${112 - (v / max) * 90}`).join(' ')
  return (
    <svg viewBox="0 0 410 142" className="line-chart" role="img" aria-label="Visits by hour">
      <defs>
        <linearGradient id="area" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#c4553f" stopOpacity=".35" />
          <stop offset="1" stopColor="#c4553f" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[25, 55, 85, 115].map((y) => (
        <line key={y} x1="15" x2="405" y1={y} y2={y} stroke="#ead6d6" />
      ))}
      <polygon points={`18,130 ${pts} 389,130`} fill="url(#area)" />
      <polyline points={pts} fill="none" stroke="#c4553f" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      {vals.map((v, i) => (
        <circle key={i} cx={18 + i * 26.5} cy={112 - (v / max) * 90} r="2.6" fill="#8d2a38" />
      ))}
      <text x="15" y="140" className="chart-text">7 AM</text>
      <text x="174" y="140" className="chart-text">2 PM</text>
      <text x="365" y="140" className="chart-text">9 PM</text>
    </svg>
  )
}

function conic(parts: { value: number; color: string }[]) {
  const total = parts.reduce((a, p) => a + p.value, 0)
  if (!total) return '#eadcdc'
  let acc = 0
  return `conic-gradient(${parts
    .map((p) => {
      const start = acc
      acc += (p.value / total) * 100
      return `${p.color} ${start}% ${acc}%`
    })
    .join(', ')})`
}

export default function ManagerDashboard() {
  const main = useApi<MainData>('/api/manager/dashboard')
  const insight = useApi<Insights>('/api/manager/insights')
  const overview = useApi<Overview>('/api/manager/overview')
  const [tab, setTab] = useState<Tab>('overview')
  const [day, setDay] = useState('Monday')
  const [group, setGroup] = useState('Female')
  const [start, setStart] = useState('07:00')
  const [end, setEnd] = useState('11:00')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  const loading = main.loading || insight.loading || overview.loading
  const error = main.error || insight.error || overview.error
  const s = main.data?.stats
  const i = insight.data
  const o = overview.data

  const reloadMain = main.reload
  const reloadInsight = insight.reload
  const reloadOverview = overview.reload
  const reloadAll = () => {
    reloadMain()
    reloadInsight()
    reloadOverview()
  }
  useEffect(() => {
    const timer = window.setInterval(() => {
      reloadMain()
      reloadInsight()
      reloadOverview()
    }, 30000)
    return () => window.clearInterval(timer)
  }, [reloadMain, reloadInsight, reloadOverview])

  const revenueMax = Math.max(1, ...(main.data?.revenue_by_month.map((m) => Number(m.total)) || [1]))
  const staffSummary = useMemo(
    () => (i?.staffing || []).map((x) => ({ ...x, state: Number(x.Trainers) === 0 ? 'Understaffed' : Number(x.Trainers) >= 4 ? 'Overstaffed' : 'Well staffed' })),
    [i?.staffing],
  )

  const membership = o?.membership ?? { active: 0, expiring: 0, expired: 0 }
  const eligible = membership.active + membership.expiring
  const checked = o?.checkins_today ?? 0
  const attendPct = eligible ? Math.min(100, Math.round((checked / eligible) * 100)) : 0
  const trend = useMemo(() => {
    const byDay = new Map((o?.trend ?? []).map((t) => [String(t.Day).slice(0, 10), Number(t.Visits)]))
    return Array.from({ length: 7 }, (_, k) => {
      const d = new Date()
      d.setDate(d.getDate() - (6 - k))
      return { label: d.toLocaleDateString('en-US', { weekday: 'short' }), value: byDay.get(dateStr(d)) ?? 0 }
    })
  }, [o?.trend])
  const trendMax = Math.max(1, ...trend.map((t) => t.value))
  const leader = o?.reward_leader
  const leaderPts = Math.max(0, Number(leader?.Points ?? 0))
  const toGo = Math.max(0, 500 - leaderPts)
  const planParts = (i?.plans || []).map((p, idx) => ({ value: Number(p.Members), color: planPalette[idx % planPalette.length] }))

  async function addSlot(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    setMessage('')
    try {
      await api.post('/api/manager/access-slots', { day_of_week: day, access_group: group, start_time: start, end_time: end, is_active: true })
      setMessage('Access slot saved.')
      reloadInsight()
    } catch (err) {
      setMessage((err as Error).message)
    } finally {
      setSaving(false)
    }
  }
  async function removeSlot(id: number) {
    try {
      await api.del(`/api/manager/access-slots/${id}`)
      reloadInsight()
    } catch (err) {
      setMessage((err as Error).message)
    }
  }

  const quick: { to: string; label: string; icon: IconName; tone: string }[] = [
    { to: '/manager/members', label: 'Manage members', icon: 'users', tone: 't1' },
    { to: '/manager/trainers', label: 'Manage trainers', icon: 'dumbbell', tone: 't2' },
    { to: '/manager/payments', label: 'Payments', icon: 'dollar', tone: 't3' },
    { to: '/manager/rooms', label: 'Rooms & equipment', icon: 'grid', tone: 't4' },
  ]

  return (
    <div className="page">
      <div className="toolbar">
        <Tabs
          tabs={[
            { key: 'overview', label: 'Overview', icon: 'home' },
            { key: 'insights', label: 'Insights', icon: 'chart' },
            { key: 'operations', label: 'Operations', icon: 'sliders' },
          ]}
          value={tab}
          onChange={setTab}
        />
        <span className="count">{main.data?.gym ? `${main.data.gym.Name} · ${main.data.gym.Location}` : ''}</span>
        <span className="grow" />
        <Button variant="ghost" small onClick={reloadAll}>
          <Icon name="refresh" size={14} /> Refresh
        </Button>
      </div>
      <Status loading={loading && !s} error={error} />

      {s && i && o && tab === 'overview' && (
        <div className="dash-over">
          <section className="hero">
            <div className="hero-copy">
              <h2>
                Stronger
                <br />
                Healthier
                <br />
                <em>Happier!</em>
              </h2>
              <p>Manage your gym, members, classes, and rewards — all in one place.</p>
            </div>
            <div className="hero-photo" style={{ backgroundImage: `url(${heroImage})` }} />
          </section>

          <Card className="qr-card">
            <CardHead icon="scan" title="Member QR Check-In" />
            <div className="qr-body">
              <div className="scan-frame">
                <Icon name="scan" size={48} />
              </div>
              <p>Scan a member&apos;s QR code to record attendance and earn points.</p>
            </div>
            <Link to="/manager/qr-checkin" className="btn block">
              <Icon name="scan" size={16} /> Open QR Scanner
            </Link>
          </Card>

          <section className="kpis">
            <div className="kpi pink">
              <span className="ico"><Icon name="users" size={19} /></span>
              <div><b>{s.members}</b><small>Total Members</small></div>
            </div>
            <div className="kpi yellow">
              <span className="ico"><Icon name="calendarCheck" size={19} /></span>
              <div><b>{o.checkins_today}</b><small>Check-Ins Today</small></div>
            </div>
            <div className="kpi green">
              <span className="ico"><Icon name="dumbbell" size={19} /></span>
              <div><b>{o.active_trainers}</b><small>Active Trainers</small></div>
            </div>
            <div className="kpi purple">
              <span className="ico"><Icon name="star" size={19} /></span>
              <div><b>{o.points_awarded.toLocaleString()}</b><small>Points Awarded</small></div>
            </div>
          </section>

          <Card className="attend">
            <CardHead icon="users" title="Today's Attendance" />
            <div className="attend-body">
              <div className="donut" style={{ background: conic([{ value: attendPct, color: '#7cb518' }, { value: 100 - attendPct, color: '#e6dcdc' }]) }}>
                <div><b>{attendPct}%</b></div>
              </div>
              <div className="legend">
                <div><i style={{ background: '#7cb518' }} /><b>{checked}</b> Checked In</div>
                <div><i style={{ background: '#d8cccc' }} /><b>{Math.max(0, eligible - checked)}</b> Not Checked In</div>
              </div>
            </div>
          </Card>

          <Card className="mship">
            <CardHead icon="card" title="Membership Overview" />
            <div className="mship-body">
              <div className="stat-tile green"><b>{membership.active}</b><span>Active</span></div>
              <div className="stat-tile yellow"><b>{membership.expiring}</b><span>Expiring Soon</span></div>
              <div className="stat-tile red"><b>{membership.expired}</b><span>Expired</span></div>
            </div>
          </Card>

          <Card className="rewards">
            <CardHead icon="gift" title="Rewards & Discounts">
              <span className="card-tag">{o.discounts.available} ready · {o.discounts.applied} used</span>
            </CardHead>
            <div className="reward-body">
              <div className="reward-big">
                {leaderPts} <small>/ 500 Points{leader ? ` · ${leader.Name}` : ''}</small>
              </div>
              <div className="progress"><i style={{ width: `${Math.min(100, (leaderPts / 500) * 100)}%` }} /></div>
              <div className="reward-note">
                <span className="coin"><Icon name="gift" size={17} /></span>
                <span>{leader ? (toGo > 0 ? `Top member needs ${toGo} more points to unlock 10% off.` : 'A member has unlocked 10% off their next membership!') : 'No reward points yet.'}</span>
              </div>
            </div>
          </Card>

          <Card className="trend">
            <CardHead icon="chart" title="Check-In Trend">
              <span className="card-tag">Last 7 days</span>
            </CardHead>
            <div className="bars">
              {trend.map((t, idx) => (
                <div className="bar-col" key={idx}>
                  <em>{t.value}</em>
                  <div className="bar-track"><i style={{ height: `${(t.value / trendMax) * 100}%` }} /></div>
                  <small>{t.label}</small>
                </div>
              ))}
            </div>
          </Card>

          <Card className="quick">
            <CardHead icon="zap" title="Quick Actions" />
            <div className="quick-grid">
              {quick.map((q) => (
                <Link key={q.to} to={q.to} className={`quick-tile ${q.tone}`}>
                  <Icon name={q.icon} size={22} />
                  {q.label}
                </Link>
              ))}
            </div>
          </Card>

          <Card className="upcoming">
            <CardHead icon="calendar" title="Upcoming Sessions" />
            <div className="card-body sessions">
              {o.upcoming.length === 0 && <p className="muted">No upcoming bookings yet.</p>}
              {o.upcoming.map((u, idx) => (
                <div className="session" key={idx}>
                  <span className="thumb"><Icon name={u.Booking_Type === 'Group Class' ? 'users' : 'dumbbell'} size={20} /></span>
                  <div className="info">
                    <b>{u.Booking_Type}</b>
                    <small><Icon name="clock" size={12} />{String(u.Booking_Date).slice(5, 10)} · {u.Start_Time}–{u.End_Time}</small>
                  </div>
                  <div className="seats">
                    {u.Booking_Type === 'Group Class' ? `${u.Booked}/${o.class_seats}` : u.Booked}
                    <small>Booked</small>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {s && i && tab === 'insights' && (
        <div className="dash-grid">
          <Card>
            <CardHead icon="activity" title="Gym activity">
              <span className="card-tag">{i.hourly_visits.reduce((a, x) => a + Number(x.Visits), 0)} visits · last 30 days</span>
            </CardHead>
            <div className="chart-fill"><LineChart rows={i.hourly_visits} /></div>
            <div className="best-strip">
              <span>BEST TIME TO VISIT</span>
              <strong>{i.best_hour ? `${String(i.best_hour.Hour).padStart(2, '0')}:00 – ${String(Number(i.best_hour.Hour) + 1).padStart(2, '0')}:00` : 'Collecting visit data'}</strong>
              <small>Quietest open hour in the last 30 days</small>
            </div>
          </Card>

          <Card>
            <CardHead icon="dollar" title="Revenue performance">
              <span className="card-tag">Total {money(s.revenue)}</span>
            </CardHead>
            <div className="rev-body">
              <div>
                <div className="bars">
                  {main.data?.revenue_by_month.slice(-8).map((m) => (
                    <div className="bar-col" key={m.month}>
                      <em>{money(m.total).replace('.00', '')}</em>
                      <div className="bar-track"><i className="alt" style={{ height: `${(Number(m.total) / revenueMax) * 100}%` }} /></div>
                      <small>{m.month.slice(5)}</small>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <div className="label-sm">Top paying members</div>
                <div className="top-list">
                  {main.data?.top_members.slice(0, 5).map((m, idx) => (
                    <div className="top-row" key={m.Member_ID}><span>0{idx + 1}</span><b>{m.Name}</b><strong>{money(m.Total)}</strong></div>
                  ))}
                  {!main.data?.top_members.length && <p className="muted">No payment data yet.</p>}
                </div>
              </div>
            </div>
          </Card>

          <Card>
            <CardHead icon="bell" title="Members needing attention">
              <span className="card-tag">{i.inactive_members.length + i.due_members.length} alerts</span>
            </CardHead>
            <div className="card-body rows">
              {i.due_members.slice(0, 6).map((m) => (
                <div className="row-between" key={`due-${m.Member_ID}`}>
                  <div className="person">
                    <span className="avatar warm">{m.First_Name[0]}{m.Last_Name[0]}</span>
                    <span className="meta"><b>{m.First_Name} {m.Last_Name}</b><small>{Number(m.Days_Left) < 0 ? 'Payment overdue' : `Renewal in ${m.Days_Left} days`}</small></span>
                  </div>
                  <a className="chip-link" href={`mailto:${m.Email}?subject=IronPulse%20membership%20renewal`}><Icon name="mail" size={13} /> Contact</a>
                </div>
              ))}
              {i.inactive_members.slice(0, 6).map((m) => (
                <div className="row-between" key={`inactive-${m.Member_ID}`}>
                  <div className="person">
                    <span className="avatar">{m.First_Name[0]}{m.Last_Name[0]}</span>
                    <span className="meta"><b>{m.First_Name} {m.Last_Name}</b><small>No check-in for 14+ days</small></span>
                  </div>
                  <a className="chip-link" href={`mailto:${m.Email}?subject=We%20miss%20you%20at%20IronPulse`}><Icon name="mail" size={13} /> Contact</a>
                </div>
              ))}
              {!i.inactive_members.length && !i.due_members.length && <p className="muted">No urgent member alerts.</p>}
            </div>
          </Card>

          <Card>
            <CardHead icon="layers" title="Plan distribution">
              <span className="card-tag">{s.members} members</span>
            </CardHead>
            <div className="plan-body">
              <div className="donut" style={{ background: conic(planParts) }}><div><b>{s.members}</b><small>Members</small></div></div>
              <div className="legend">
                {i.plans.map((p, idx) => (
                  <div key={p.Plan_Name}><i style={{ background: planPalette[idx % planPalette.length] }} />{p.Plan_Name} <b>{p.Members}</b></div>
                ))}
              </div>
            </div>
          </Card>
        </div>
      )}

      {s && i && tab === 'operations' && (
        <div className="dash-grid">
          <Card>
            <CardHead icon="grid" title="Room occupancy">
              <span className="card-tag">Live</span>
            </CardHead>
            <div className="big-stat"><b>{i.inside}</b><span>/ {i.capacity} people inside now · {i.occupancy_percent}%</span></div>
            <div className="card-body rows">
              {i.occupancy.map((r) => {
                const pct = Math.round((Number(r.Inside) / Number(r.Capacity)) * 100)
                return (
                  <div className="row-between" key={r.Room_ID}>
                    <div><b>{r.Room_Name}</b><small>{r.Inside} people · capacity {r.Capacity}</small></div>
                    <div className="room-meter"><div className="progress terra"><i style={{ width: `${Math.min(100, pct)}%` }} /></div><b>{pct}%</b></div>
                  </div>
                )
              })}
            </div>
          </Card>

          <Card>
            <CardHead icon="users" title="Staffing insights">
              <span className="card-tag">Shift overview</span>
            </CardHead>
            <div className="card-body rows">
              {staffSummary.map((x) => (
                <div className="row-between" key={x.Shift_ID}>
                  <div><b>{x.Day_Of_Week}</b><small>{x.Start_Time} – {x.End_Time}</small></div>
                  <span className={`pill ${x.state === 'Understaffed' ? 'under' : x.state === 'Overstaffed' ? 'over' : 'good'}`}>{x.state} · {x.Trainers}</span>
                </div>
              ))}
              {staffSummary.length === 0 && <p className="muted">No shifts configured yet.</p>}
            </div>
            <p className="helper">Zero scheduled trainers is understaffed; four or more is flagged for review as potentially overstaffed.</p>
          </Card>

          <Card>
            <CardHead icon="shield" title="Gender-specific schedule">
              <span className="card-tag">Edit access</span>
            </CardHead>
            <div className="card-body rows">
              {i.access_slots.map((slot) => (
                <div className="slot" key={slot.Slot_ID}>
                  <span className={`sym ${slot.Access_Group.toLowerCase()}`}><Icon name={slot.Access_Group === 'Mixed' ? 'users' : 'user'} size={16} /></span>
                  <span className="meta"><b>{slot.Access_Group} access</b><small>{slot.Day_Of_Week} · {slot.Start_Time}–{slot.End_Time}</small></span>
                  <button className="icon-btn" onClick={() => removeSlot(slot.Slot_ID)} title="Remove slot" aria-label="Remove slot"><Icon name="x" size={14} /></button>
                </div>
              ))}
            </div>
            <form className="slot-form" onSubmit={addSlot}>
              <select className="input" value={day} onChange={(e) => setDay(e.target.value)}>{days.map((d) => <option key={d}>{d}</option>)}</select>
              <select className="input" value={group} onChange={(e) => setGroup(e.target.value)}><option>Female</option><option>Male</option><option>Mixed</option></select>
              <input className="input" type="time" value={start} onChange={(e) => setStart(e.target.value)} />
              <input className="input" type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
              <Button type="submit" small disabled={saving}>{saving ? 'Saving…' : 'Add slot'}</Button>
            </form>
            {message && <p className="helper">{message}</p>}
          </Card>

          <Card>
            <CardHead icon="target" title="Operational watchlist" />
            <div className="card-body watch">
              <div className="row-between"><span>Members without a training plan</span><strong>{s.members_without_training_plan}</strong></div>
              <div className="row-between"><span>Equipment under repair</span><strong>{s.equipment_under_repair}</strong></div>
              <div className="row-between"><span>Trainers without active clients</span><strong>{s.trainers_without_clients}</strong></div>
              <div className="row-between"><span>Members who never used a room</span><strong>{s.members_never_used_a_room}</strong></div>
              <div className="row-between"><span>Rooms · Trainers</span><strong>{s.rooms} · {s.trainers}</strong></div>
            </div>
          </Card>
        </div>
      )}
    </div>
  )
}

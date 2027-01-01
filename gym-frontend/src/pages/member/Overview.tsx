import { useEffect, useState, type CSSProperties, type FormEvent } from 'react'
import { api } from '../../api'
import heroImage from '../../assets/ironpulse-hero.png'
import Icon from '../../components/Icon'
import { Badge, Button, Card, CardHead, Field, Notice, Status, Tabs, inputClass } from '../../components/ui'
import { todayStr, tomorrowStr } from '../../format'
import { useApi } from '../../hooks'
import type { MemberOverview } from '../../types/api'

type Experience = {
  streak: number; weekly_visits: number; weekly_target: number; points: number; total_visits: number
  leaderboard: { Member_ID: number; Name: string; Points: number }[]
  bookings: { Booking_ID: number; Booking_Date: string; Start_Time: string; End_Time: string; Booking_Type: string; Status: string; Trainer_Name: string | null }[]
  card: { QR_Token: string; QR_SVG: string; Gender: string | null; Membership_End_Date: string; Membership_Plan: string }
  trainers: { Trainer_ID: number; Trainer_Name: string; Specialization: string; Average_Rating: number | null }[]
  available_discount: { Discount_ID: number; Discount_Percent: number } | null
  can_redeem: boolean
  access_slots: { Day_Of_Week: string; Access_Group: string; Start_Time: string; End_Time: string }[]
}
type Tab = 'home' | 'book' | 'community'

export default function MemberOverviewPage() {
  const member = useApi<MemberOverview>('/api/member/overview')
  const experience = useApi<Experience>('/api/member/experience')
  const [tab, setTab] = useState<Tab>('home')
  const [target, setTarget] = useState('3')
  const [bookingDate, setBookingDate] = useState(tomorrowStr())
  const [bookingStart, setBookingStart] = useState('12:00')
  const [bookingEnd, setBookingEnd] = useState('13:00')
  const [bookingType, setBookingType] = useState('Personal Training')
  const [trainerId, setTrainerId] = useState('')
  const [rating, setRating] = useState('5')
  const [feedback, setFeedback] = useState('')
  const [gender, setGender] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const m = member.data?.member
  const x = experience.data
  const today = todayStr()
  const dueDays = m?.Membership_End_Date ? Math.ceil((new Date(`${m.Membership_End_Date.slice(0, 10)}T00:00:00`).getTime() - new Date(`${today}T00:00:00`).getTime()) / 86400000) : null
  const goalPct = x ? Math.min(100, Math.round((x.weekly_visits / x.weekly_target) * 100)) : 0
  const weeklyTarget = x?.weekly_target
  useEffect(() => { if (weeklyTarget) setTarget(String(weeklyTarget)) }, [weeklyTarget])

  function refresh() { member.reload(); experience.reload() }
  async function setWeeklyGoal(e: FormEvent) { e.preventDefault(); try { await api.put('/api/member/goal', { weekly_visit_target: Number(target) }); setNotice('Your weekly goal has been updated.'); experience.reload() } catch (err) { setNotice((err as Error).message) } }
  async function createBooking(e: FormEvent) { e.preventDefault(); setBusy(true); setNotice(''); try { await api.post('/api/member/bookings', { booking_date: bookingDate, start_time: bookingStart, end_time: bookingEnd, trainer_id: trainerId ? Number(trainerId) : null, booking_type: bookingType }); setNotice('Your session request has been booked.'); experience.reload() } catch (err) { setNotice((err as Error).message) } finally { setBusy(false) } }
  async function cancelBooking(id: number) { try { await api.del(`/api/member/bookings/${id}`); setNotice('Booking cancelled. If a class seat opened, the next member on the waitlist was promoted.'); experience.reload() } catch (err) { setNotice((err as Error).message) } }
  async function redeemReward() { try { await api.post('/api/member/redeem-reward', {}); setNotice('You unlocked a 10% discount on your next membership payment!'); experience.reload() } catch (err) { setNotice((err as Error).message) } }
  async function rateTrainer(e: FormEvent) { e.preventDefault(); if (!trainerId) { setNotice('Choose a trainer first.'); return } try { await api.post('/api/member/rate-trainer', { trainer_id: Number(trainerId), rating: Number(rating), feedback }); setNotice('Thank you! Your trainer rating has been saved.'); setFeedback('') } catch (err) { setNotice((err as Error).message) } }
  async function updateGender(e: FormEvent) { e.preventDefault(); try { await api.put('/api/member/profile/gender', { gender: gender || m?.Gender }); setNotice('Your access profile has been updated.'); refresh() } catch (err) { setNotice((err as Error).message) } }

  if (!m || !x) return <div className="page"><Status loading={member.loading || experience.loading} error={member.error || experience.error} /></div>

  const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' })
  const expired = dueDays !== null && dueDays < 0

  return (
    <div className="page">
      <div className="toolbar">
        <Tabs
          tabs={[
            { key: 'home', label: 'My pass & goals', icon: 'home' },
            { key: 'book', label: 'Book & rate', icon: 'calendar' },
            { key: 'community', label: 'Community & access', icon: 'award' },
          ]}
          value={tab}
          onChange={setTab}
        />
        <span className="grow" />
        <Badge tone={expired ? 'red' : 'green'}>{expired ? 'Membership expired' : 'Membership active'}</Badge>
      </div>
      {notice && <Notice tone="ok" onClose={() => setNotice('')}>{notice}</Notice>}

      {tab === 'home' && (
        <div className="member-grid">
          <section className="hero member">
            <div className="hero-copy">
              <h2>Hey, <em>{m.First_Name}!</em></h2>
              <p>Show up for yourself. The progress will follow. · {m.Gym_Name}</p>
              <div className="hero-actions">
                <Button small onClick={() => setTab('book')}><Icon name="calendar" size={14} /> Book a session</Button>
              </div>
            </div>
            <div className="hero-photo" style={{ backgroundImage: `url(${heroImage})` }} />
          </section>

          <section className="metrics">
            <div className="metric pink">
              <span className="ico"><Icon name="flame" size={20} /></span>
              <div className="txt"><small>Current streak</small><b>{x.streak} <em>days</em></b></div>
            </div>
            <div className="metric yellow">
              <span className="ico"><Icon name="target" size={20} /></span>
              <div className="txt"><small>This week</small><b>{x.weekly_visits}<em> / {x.weekly_target}</em></b><div className="progress"><i style={{ width: `${goalPct}%` }} /></div></div>
            </div>
            <div className="metric green">
              <span className="ico"><Icon name="star" size={20} /></span>
              <div className="txt"><small>Reward points</small><b>{x.points.toLocaleString()}</b><p>{x.available_discount ? `${x.available_discount.Discount_Percent}% discount ready.` : x.can_redeem ? 'You unlocked a reward!' : 'Every visit brings you closer.'}</p></div>
            </div>
          </section>

          <Card className="pass-card">
            <CardHead icon="card" title="Digital membership card">
              <button className="card-link no-print" onClick={() => window.print()} style={{ background: 'none', border: 0 }}><Icon name="printer" size={13} /> Print card</button>
            </CardHead>
            <div className="pass-wrap">
              <div className="digital-pass" id="membership-card">
                <div className="pass-top"><span>IRONPULSE</span><span>MEMBER PASS</span></div>
                <div>
                  <div className="pass-name">{m.First_Name} {m.Last_Name}</div>
                  <div className="pass-meta"><span>{x.card.Membership_Plan}</span><span>#{m.Member_ID.toString().padStart(5, '0')}</span></div>
                </div>
                <div className="pass-foot">
                  <div>
                    <small>VALID UNTIL</small><b>{m.Membership_End_Date.slice(0, 10)}</b>
                    <div style={{ height: 6 }} />
                    <small>ACCESS PROFILE</small><b>{m.Gender || 'Not selected'}</b>
                  </div>
                  <img className="pass-qr" src={x.card.QR_SVG} alt="Membership QR code" />
                </div>
              </div>
            </div>
            <div className="toolbar no-print" style={{ marginTop: 6 }}>
              <span className="helper" style={{ margin: 0 }}>Present this QR code at the gym entrance.</span>
              <span className="grow" />
              <Button variant="ghost" small onClick={() => { void navigator.clipboard?.writeText(x.card.QR_Token); setNotice('QR token copied. The manager can paste it on the QR Check-in page.') }}>Copy token</Button>
            </div>
          </Card>

          <Card className="goal-card">
            <CardHead icon="target" title="Weekly target" />
            <div className="goal-split">
              <div className="ring" style={{ '--p': `${goalPct * 3.6}deg` } as CSSProperties}><b>{goalPct}%</b></div>
              <form onSubmit={setWeeklyGoal} className="form">
                <p className="muted">Your goal is to make movement a habit, not a chore.</p>
                <Field label="Visits per week">
                  <select className={inputClass} value={target} onChange={(e) => setTarget(e.target.value)}>
                    {[2, 3, 4, 5, 6].map((n) => (<option key={n} value={n}>{n} visits</option>))}
                  </select>
                </Field>
                <Button type="submit" small>Update goal</Button>
                <p className="small muted">{x.weekly_visits} visits completed this week · {Math.max(0, x.weekly_target - x.weekly_visits)} to go</p>
              </form>
            </div>
          </Card>
        </div>
      )}

      {tab === 'book' && (
        <div className="split even">
          <Card>
            <CardHead icon="calendar" title="Book a training session" />
            <div className="card-body" id="book-session">
              <form className="booking-form" onSubmit={createBooking}>
                <Field label="Date"><input className={inputClass} type="date" min={today} value={bookingDate} onChange={(e) => setBookingDate(e.target.value)} required /></Field>
                <Field label="Start"><input className={inputClass} type="time" value={bookingStart} onChange={(e) => setBookingStart(e.target.value)} required /></Field>
                <Field label="End"><input className={inputClass} type="time" value={bookingEnd} onChange={(e) => setBookingEnd(e.target.value)} required /></Field>
                <Field label="Session type">
                  <select className={inputClass} value={bookingType} onChange={(e) => setBookingType(e.target.value)}><option>Personal Training</option><option>Group Class</option></select>
                </Field>
                <Field label="Trainer (optional)">
                  <select className={inputClass} value={trainerId} onChange={(e) => setTrainerId(e.target.value)}>
                    <option value="">Any available</option>
                    {x.trainers.map((t) => (<option key={t.Trainer_ID} value={t.Trainer_ID}>{t.Trainer_Name}</option>))}
                  </select>
                </Field>
                <Button type="submit" disabled={busy}>{busy ? 'Booking…' : 'Confirm booking'}</Button>
              </form>
              <div className="label-sm" style={{ marginTop: 14 }}>Upcoming bookings</div>
              <div className="booking-list">
                {x.bookings.length ? x.bookings.slice(0, 4).map((b) => (
                  <div className="booking-item" key={b.Booking_ID}>
                    <span className="date">{b.Booking_Date.slice(5, 10)}</span>
                    <span className="meta"><b>{b.Booking_Type}</b><small>{b.Start_Time}–{b.End_Time} · {b.Trainer_Name || 'Group session'}</small></span>
                    <Badge tone={b.Status === 'Waitlisted' ? 'yellow' : 'green'}>{b.Status}</Badge>
                    <button className="link-btn" onClick={() => cancelBooking(b.Booking_ID)}>Cancel</button>
                  </div>
                )) : <p className="muted">No upcoming bookings yet. Make your first one above.</p>}
              </div>
            </div>
          </Card>

          <Card>
            <CardHead icon="star" title="Rate your trainer" />
            <div className="card-body">
              {x.trainers.length ? (
                <form className="form" onSubmit={rateTrainer}>
                  <Field label="Trainer">
                    <select className={inputClass} value={trainerId} onChange={(e) => setTrainerId(e.target.value)}>
                      <option value="">Choose trainer</option>
                      {x.trainers.map((t) => (<option key={t.Trainer_ID} value={t.Trainer_ID}>{t.Trainer_Name}</option>))}
                    </select>
                  </Field>
                  <Field label="Your rating">
                    <select className={inputClass} value={rating} onChange={(e) => setRating(e.target.value)}>
                      <option value="5">★★★★★ · Excellent</option><option value="4">★★★★ · Very good</option><option value="3">★★★ · Good</option><option value="2">★★ · Needs improvement</option><option value="1">★ · Poor</option>
                    </select>
                  </Field>
                  <Field label="Feedback (optional)">
                    <textarea className={inputClass} rows={2} value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder="What did you enjoy about your session?" />
                  </Field>
                  <div><Button type="submit" small>Submit rating</Button></div>
                </form>
              ) : <p className="muted">Once a trainer is assigned to you, you&apos;ll be able to rate your sessions here.</p>}
              {x.trainers.map((t) => (
                <div className="trainer-row" key={t.Trainer_ID}>
                  <span className="avatar">{t.Trainer_Name.split(' ').map((v) => v[0]).join('')}</span>
                  <span className="meta"><b>{t.Trainer_Name}</b><small>{t.Specialization}</small></span>
                  <strong>★ {t.Average_Rating || '—'}</strong>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === 'community' && (
        <div className="dash-grid" style={{ gridTemplateRows: 'minmax(0, 1fr)', gridTemplateColumns: '1fr 1fr 1fr' }}>
          <Card>
            <CardHead icon="crown" title="Community leaderboard" />
            <div className="card-body">
              <div className="rows" style={{ gap: 4 }}>
                {x.leaderboard.map((l, index) => (
                  <div className={`leader ${l.Member_ID === m.Member_ID ? 'you' : ''}`} key={l.Member_ID}>
                    <span className="rank">{index + 1}</span>
                    <b>{l.Name}{l.Member_ID === m.Member_ID ? ' · You' : ''}</b>
                    <strong>{l.Points} pts</strong>
                  </div>
                ))}
              </div>
            </div>
            {x.available_discount
              ? <div className="notice ok" style={{ marginTop: 8 }}>You have an unused {x.available_discount.Discount_Percent}% discount for your next membership payment.</div>
              : x.can_redeem
                ? <Button className="block" onClick={redeemReward} style={{ marginTop: 8 }}><Icon name="gift" size={15} /> Redeem 500 points for 10% off</Button>
                : <p className="helper">Earn 10 points per verified gym visit. At 500 points, unlock 10% off your next membership payment.</p>}
          </Card>

          <Card>
            <CardHead icon="award" title="Your achievements" />
            <div className="card-body">
              <div className="achievements">
                <div className={`achievement ${x.total_visits >= 1 ? 'earned' : ''}`}><Icon name="sparkle" size={22} /><b>First step</b><small>1 visit</small></div>
                <div className={`achievement ${x.streak >= 7 ? 'earned' : ''}`}><Icon name="flame" size={22} /><b>On a roll</b><small>7-day streak</small></div>
                <div className={`achievement ${x.total_visits >= 10 ? 'earned' : ''}`}><Icon name="dumbbell" size={22} /><b>Regular</b><small>10 visits</small></div>
                <div className={`achievement ${x.total_visits >= 30 ? 'earned' : ''}`}><Icon name="crown" size={22} /><b>Committed</b><small>30 visits</small></div>
              </div>
              <p className="helper">Achievements unlock automatically as your verified visits and streaks grow.</p>
            </div>
          </Card>

          <Card>
            <CardHead icon="shield" title="Gym session preference" />
            <div className="card-body">
              <p className="muted small">Choose the profile that determines which scheduled access sessions you can enter. Mixed sessions are open to all members.</p>
              <form onSubmit={updateGender} className="form" style={{ marginTop: 8 }}>
                <Field label="Access profile">
                  <select className={inputClass} value={gender || m.Gender || ''} onChange={(e) => setGender(e.target.value)} required>
                    <option value="">Select access profile</option><option>Female</option><option>Male</option><option>Other</option>
                  </select>
                </Field>
                <div><Button type="submit" small>Save preference</Button></div>
              </form>
              <div className="hours">
                <b className="small">Today&apos;s access hours · {todayName}</b>
                {x.access_slots.filter((slot) => slot.Day_Of_Week === todayName).map((slot, index) => (
                  <div className="row-between" key={index}><span>{slot.Access_Group}</span><strong>{slot.Start_Time}–{slot.End_Time}</strong></div>
                ))}
              </div>
              <div className="renewal">
                <Icon name="clock" size={18} />
                <div>
                  <b>{expired ? 'Membership expired' : dueDays !== null && dueDays <= 7 ? `Renewal in ${dueDays} days` : 'Membership active'}</b>
                  <small>Valid until {m.Membership_End_Date.slice(0, 10)}. {dueDays !== null && dueDays <= 7 ? 'Contact the gym to renew before your access ends.' : 'Keep your membership up to date.'}</small>
                </div>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  )
}

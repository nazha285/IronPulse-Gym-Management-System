import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { api } from '../api'
import { displayName } from '../format'
import Icon from './Icon'

/** Close a dropdown when the person clicks anywhere else. */
function useOutside(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close()
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open, close])
  return ref
}

export function SearchBox() {
  const [q, setQ] = useState('')
  const navigate = useNavigate()
  function submit(e: FormEvent) {
    e.preventDefault()
    navigate(`/manager/members${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`)
  }
  return (
    <form className="search" onSubmit={submit} role="search">
      <Icon name="search" size={16} />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search members by name or email…" aria-label="Search members" />
    </form>
  )
}

type Alerts = {
  inactive_members: { Member_ID: number; First_Name: string; Last_Name: string; Email: string }[]
  due_members: { Member_ID: number; First_Name: string; Last_Name: string; Email: string; Days_Left: number }[]
}

export function NotificationBell() {
  const [open, setOpen] = useState(false)
  const [data, setData] = useState<Alerts | null>(null)
  const ref = useOutside(open, () => setOpen(false))
  const navigate = useNavigate()

  useEffect(() => {
    api.get<Alerts>('/api/manager/insights').then(setData).catch(() => setData(null))
  }, [])

  const items = [
    ...(data?.due_members ?? []).map((m) => ({
      key: `d${m.Member_ID}`,
      name: `${m.First_Name} ${m.Last_Name}`,
      text: Number(m.Days_Left) < 0 ? 'Membership expired' : `Renewal in ${m.Days_Left} days`,
    })),
    ...(data?.inactive_members ?? []).map((m) => ({
      key: `i${m.Member_ID}`,
      name: `${m.First_Name} ${m.Last_Name}`,
      text: 'No check-in for 14+ days',
    })),
  ]

  return (
    <div className="menu-wrap" ref={ref}>
      <button className="round-btn" onClick={() => setOpen(!open)} aria-label="Alerts">
        <Icon name="bell" size={18} />
        {items.length > 0 && <span className="dot" />}
      </button>
      {open && (
        <div className="dropdown">
          <h4>Alerts ({items.length})</h4>
          {items.length === 0 && <div className="empty">No urgent member alerts.</div>}
          {items.slice(0, 6).map((it) => (
            <button key={it.key} className="item" onClick={() => { setOpen(false); navigate('/manager/members') }}>
              <Icon name="user" size={16} />
              <span>
                <b>{it.name}</b>
                <small>{it.text}</small>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function UserMenu({ email, roleLabel, onSignOut }: { email: string; roleLabel: string; onSignOut: () => void }) {
  const [open, setOpen] = useState(false)
  const ref = useOutside(open, () => setOpen(false))
  const name = displayName(email)
  return (
    <div className="menu-wrap" ref={ref}>
      <button className="user-pill" onClick={() => setOpen(!open)} aria-haspopup="menu" aria-expanded={open}>
        <span className="avatar">{name.charAt(0)}</span>
        <span>{name}</span>
        <Icon name="chevronDown" size={15} />
      </button>
      {open && (
        <div className="dropdown">
          <h4>{roleLabel}</h4>
          <div className="item" style={{ cursor: 'default' }}>
            <Icon name="mail" size={16} />
            <span>
              <b>{name}</b>
              <small>{email}</small>
            </span>
          </div>
          <hr />
          <button className="item" onClick={onSignOut}>
            <Icon name="logout" size={16} />
            <b>Log out</b>
          </button>
        </div>
      )}
    </div>
  )
}

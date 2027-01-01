import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Link } from 'react-router'
import heroImage from '../assets/ironpulse-hero.png'
import Icon, { type IconName } from './Icon'

export const inputClass = 'input'

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`card ${className}`}>{children}</div>
}

export function CardHead({ icon, title, children }: { icon?: IconName; title: string; children?: ReactNode }) {
  return (
    <div className="card-head">
      <h2>
        {icon && <Icon name={icon} size={17} className="icon-tint" />}
        {title}
      </h2>
      {children}
    </div>
  )
}

type Variant = 'primary' | 'ghost' | 'danger'

export function Button({
  variant = 'primary',
  small = false,
  className = '',
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; small?: boolean }) {
  const v = variant === 'primary' ? '' : variant
  return <button {...rest} type={type} className={`btn ${v} ${small ? 'sm' : ''} ${className}`} />
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="modal-back" onMouseDown={onClose}>
      <div className="modal" onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="modal-x" onClick={onClose} aria-label="Close">
            <Icon name="x" size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Field({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={`field ${className}`}>
      <span>{label}</span>
      {children}
    </label>
  )
}

export function FormError({ error }: { error: string }) {
  return error ? <p className="notice err">{error}</p> : null
}

export function Notice({ tone = 'ok', children, onClose }: { tone?: 'ok' | 'err' | 'warn'; children: ReactNode; onClose?: () => void }) {
  return (
    <div className={`notice ${tone}`}>
      <span>{children}</span>
      {onClose && (
        <button onClick={onClose} aria-label="Dismiss">
          ×
        </button>
      )}
    </div>
  )
}

export function InfoBox({ children }: { children: ReactNode }) {
  return (
    <div className="notice info">
      <Icon name="shield" size={17} />
      <span>{children}</span>
    </div>
  )
}

export function Status({ loading, error }: { loading: boolean; error: string }) {
  if (loading) return <p className="muted small">Loading…</p>
  return <FormError error={error} />
}

export function Badge({ children, tone = 'red' }: { children: ReactNode; tone?: 'red' | 'green' | 'gray' | 'yellow' | 'purple' }) {
  return <span className={`badge ${tone}`}>{children}</span>
}

export function TableWrap({ children }: { children: ReactNode }) {
  return (
    <div className="table-card">
      <table className="tbl">{children}</table>
    </div>
  )
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { key: T; label: string; icon?: IconName }[]
  value: T
  onChange: (key: T) => void
}) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.key} role="tab" aria-selected={value === t.key} className={`tab ${value === t.key ? 'active' : ''}`} onClick={() => onChange(t.key)}>
          {t.icon && <Icon name={t.icon} size={15} />}
          {t.label}
        </button>
      ))}
    </div>
  )
}

export function Brand({ subtitle = 'Gym Management' }: { subtitle?: string }) {
  return (
    <Link to="/" className="brand">
      <span className="brand-mark">
        <Icon name="dumbbell" size={22} />
      </span>
      <span>
        <strong>IronPulse</strong>
        <small>{subtitle}</small>
      </span>
    </Link>
  )
}

export function AuthShell({ title, children, wide = false }: { title: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className="auth">
      <aside className="auth-art">
        <div className="auth-art-photo" style={{ backgroundImage: `url(${heroImage})` }} />
        <Brand subtitle="Fitness Club" />
        <div className="auth-copy">
          <h2>
            Stronger.
            <br />
            Healthier.
            <br />
            <em>Happier!</em>
          </h2>
          <p>Manage your gym, members, classes and rewards, all in one place.</p>
        </div>
      </aside>
      <main className="auth-form-side">
        <div className={`auth-card ${wide ? 'wide' : ''}`}>
          <Link to="/" className="auth-back">
            <span style={{ transform: 'rotate(180deg)', display: 'inline-flex' }}>
              <Icon name="chevronRight" size={14} />
            </span>
            IronPulse home
          </Link>
          <h1>{title}</h1>
          {children}
        </div>
      </main>
    </div>
  )
}

export const money = (n: number | string | null | undefined) => `$${Number(n ?? 0).toFixed(2)}`
export const day = (s: string | null | undefined) => (s ? s.slice(0, 10) : '—')
export const when = (s: string) => s.replace('T', ' ').slice(0, 16)

/** Today's date as YYYY-MM-DD in the computer's own time zone (toISOString would give the UTC date). */
export const dateStr = (d: Date = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const todayStr = () => dateStr()
export const tomorrowStr = () => dateStr(new Date(Date.now() + 86400000))

/** "manager1@gym.com" -> "Manager 1", "alice.smith@gym.com" -> "Alice Smith" */
export function displayName(email: string | undefined | null) {
  const local = (email ?? '').split('@')[0]
  if (!local) return 'Guest'
  return local
    .replace(/([a-zA-Z])(\d)/g, '$1 $2')
    .split(/[._\s-]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
}

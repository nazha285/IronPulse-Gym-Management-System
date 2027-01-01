// Decorative dumbbell + water bottle at the bottom of the sidebar.
export default function SidebarArt() {
  return (
    <div className="sidebar-art" aria-hidden="true">
      <svg viewBox="0 0 226 120" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="113" cy="112" rx="110" ry="9" fill="#000" opacity=".12" />
        <rect x="8" y="78" width="120" height="26" rx="13" fill="#7a2230" />
        <rect x="14" y="60" width="16" height="44" rx="6" fill="#2b1a1f" />
        <rect x="30" y="52" width="14" height="60" rx="6" fill="#1d1115" />
        <rect x="44" y="72" width="62" height="12" rx="6" fill="#9a8c90" />
        <rect x="106" y="52" width="14" height="60" rx="6" fill="#1d1115" />
        <rect x="120" y="60" width="16" height="44" rx="6" fill="#2b1a1f" />
        <rect x="34" y="56" width="3" height="40" rx="2" fill="#fff" opacity=".18" />
        <rect x="160" y="30" width="38" height="14" rx="5" fill="#e8798a" />
        <rect x="156" y="42" width="46" height="66" rx="14" fill="#f0a0ad" />
        <rect x="164" y="50" width="6" height="48" rx="3" fill="#fff" opacity=".35" />
        <path d="M140 108c10-14 30-20 46-14l8 14z" fill="#f6c9c9" opacity=".9" />
      </svg>
    </div>
  )
}

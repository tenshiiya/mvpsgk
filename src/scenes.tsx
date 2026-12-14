import { useId } from 'react'

type Variant = 'before' | 'after'

export function ProjectScene({ variant = 'after', highlight = true, className = '' }: { variant?: Variant; highlight?: boolean; className?: string }) {
  return <BuildingScene variant={variant} highlight={highlight} className={className} />
}

/* ───────────────────────── Задача 1: постройки ───────────────────────── */

export function BuildingScene({ variant = 'after', highlight = true, className = '' }: { variant?: Variant; highlight?: boolean; className?: string }) {
  const uid = useId().replace(/:/g, '')
  const isAfter = variant === 'after'
  return (
    <svg className={`aerial ${className}`} viewBox="0 0 640 400" preserveAspectRatio="xMidYMid slice" aria-label={isAfter ? 'Ортофотоплан после облёта' : 'Ортофотоплан до облёта'}>
      <defs>
        <linearGradient id={`field-${uid}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#6f8a4e" /><stop offset="100%" stopColor="#435e38" /></linearGradient>
        <linearGradient id={`soil-${uid}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#a3936a" /><stop offset="100%" stopColor="#7d7150" /></linearGradient>
        <linearGradient id={`roof-${uid}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#c5ccd0" /><stop offset="100%" stopColor="#8b969c" /></linearGradient>
        <linearGradient id={`roofNew-${uid}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#e2e7e8" /><stop offset="100%" stopColor="#a3adaf" /></linearGradient>
        <filter id={`noise-${uid}`}><feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="3" stitchTiles="stitch" /><feColorMatrix type="saturate" values="0" /><feComponentTransfer><feFuncA type="linear" slope="0.12" /></feComponentTransfer></filter>
        <filter id={`shadow-${uid}`} x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="5" dy="7" stdDeviation="5" floodColor="#0b1725" floodOpacity="0.36" /></filter>
        <pattern id={`crop-${uid}`} width="15" height="15" patternUnits="userSpaceOnUse" patternTransform="rotate(18)"><rect width="15" height="15" fill="#76915a" /><path d="M0 0h2v15H0z" fill="#5d7747" opacity=".7" /><path d="M0 0h15v2H0z" fill="#8aa56a" opacity=".5" /></pattern>
      </defs>

      <rect width="640" height="400" fill={`url(#field-${uid})`} />
      <rect width="640" height="400" filter={`url(#noise-${uid})`} opacity=".5" />
      <path d="M0 0H640V118L470 154L260 120L0 158Z" fill={`url(#crop-${uid})`} opacity=".85" />
      <path d="M0 300L210 272L430 318L640 288V400H0Z" fill="#4f6b3c" />
      <path d="M0 158L260 120L470 154L640 118V288L430 318L210 272L0 300Z" fill={`url(#soil-${uid})`} opacity=".9" />
      <path d="M-20 236C140 205 280 232 400 200S590 184 660 210" stroke="#5b5f5c" strokeWidth="34" fill="none" opacity=".65" />
      <path d="M-20 236C140 205 280 232 400 200S590 184 660 210" stroke="#92958d" strokeWidth="26" fill="none" />
      <path d="M-20 236C140 205 280 232 400 200S590 184 660 210" stroke="#d7d3bc" strokeWidth="1.6" strokeDasharray="14 16" fill="none" opacity=".8" />
      {[[40,60],[72,88],[106,52],[142,78],[178,44],[214,72],[250,50],[286,82],[330,48],[366,76],[410,52],[452,84],[498,48],[540,78],[584,54],[620,88],
        [38,342],[82,368],[126,338],[170,370],[214,344],[258,374],[302,340],[346,368],[390,344],[434,374],[478,342],[522,370],[566,348],[610,372]].map(([x, y], i) => (
        <g key={i}><circle cx={x} cy={y + 4} r="14" fill="#142a1c" opacity=".3" /><circle cx={x} cy={y} r="13" fill={i % 3 === 0 ? '#294a2c' : i % 3 === 1 ? '#365b34' : '#203f27'} /><circle cx={x - 3} cy={y - 3} r="6" fill="#4a7043" opacity=".55" /></g>
      ))}
      <g filter={`url(#shadow-${uid})`}>
        <rect x="320" y="160" width="86" height="52" rx="2" fill={`url(#roof-${uid})`} transform="rotate(-4 363 186)" />
        <path d="M320 168 363 156 406 165" fill="none" stroke="#eef2f3" strokeWidth="2" opacity=".7" />
        <rect x="330" y="180" width="22" height="12" fill="#586970" opacity=".8" transform="rotate(-4 363 186)" />
      </g>
      <rect x="300" y="222" width="128" height="12" rx="2" fill="#9a9382" opacity=".85" />

      {isAfter ? (
        <g>
          <path d="M404 250 520 238 530 296 414 308Z" fill="#2a3540" opacity=".3" transform="translate(5 6)" />
          <path d="M404 250 520 238 530 296 414 308Z" fill={`url(#roofNew-${uid})`} />
          <path d="M404 250 520 238 530 296 414 308Z" fill="none" stroke="#e8ecec" strokeWidth="2" opacity=".8" />
          <path d="M420 262 505 253M420 274 507 265M421 286 509 277" stroke="#7d888c" strokeWidth="2" opacity=".6" />
          <rect x="448" y="252" width="26" height="16" fill="#4c5a60" opacity=".75" transform="rotate(-6 461 260)" />
          <path d="M250 270 330 262 338 300 258 308Z" fill="#8b7650" />
          <path d="M250 270 330 262 338 300 258 308Z" fill="none" stroke="#b7a47a" strokeWidth="2" />
          {highlight && (
            <g className="aerial-highlight">
              <rect x="392" y="226" width="150" height="92" rx="4" fill="none" stroke="#ff5c5c" strokeWidth="2.5" strokeDasharray="8 6" />
              <rect x="392" y="226" width="150" height="92" rx="4" fill="#ff4d4d" opacity=".08" />
              <g transform="translate(392 200)"><rect width="140" height="22" rx="4" fill="#ef4444" /><text x="70" y="15" textAnchor="middle" fontSize="10" fontWeight="700" fill="#fff" fontFamily="Arial, sans-serif">НОВОЕ СТРОЕНИЕ</text></g>
            </g>
          )}
        </g>
      ) : (
        <g opacity=".9"><path d="M404 250 520 238 530 296 414 308Z" fill="#4a5a3d" opacity=".65" /><circle cx="455" cy="274" r="10" fill="#35502f" /><circle cx="490" cy="268" r="9" fill="#2e4729" /></g>
      )}
      <g opacity=".4" stroke="#dceee0" strokeWidth="1" fill="none"><path d="M24 24h20M24 24v20M616 24h-20M616 24v20M24 376h20M24 376v-20M616 376h-20M616 376v-20" /></g>
    </svg>
  )
}

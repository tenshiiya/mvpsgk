import { useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import {
  AlertTriangle,
  Bell,
  Camera,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  FileText,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  Radio,
  ScanLine,
  Search,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react'
import { statusMeta, type FindingStatus } from './findings'
import { projects } from './projectData'

/* ───────────────────────── Layout ───────────────────────── */

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`logo ${compact ? 'logo--compact' : ''}`}>
      <div className="logo-mark">
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <path d="M16 2.5 28 9v14L16 29.5 4 23V9L16 2.5Z" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M16 8.5 23 12.3v7.4L16 23.5 9 19.7v-7.4L16 8.5Z" fill="currentColor" opacity=".9" />
          <circle cx="16" cy="16" r="2.6" fill="#0b1725" />
        </svg>
      </div>
      {!compact && (
        <div className="logo-text">
          <strong>Аэроконтроль</strong>
          <span>UAV CV lab · земельный контроль</span>
        </div>
      )}
    </div>
  )
}

export function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const location = useLocation()
  const activeProject = projects.find((p) => location.pathname.includes(`/project/${p.num}`))

  const mainNav = [
    { to: '/', label: 'Обзор задачи', icon: LayoutDashboard, end: true },
    { to: '/media', label: 'Съёмка БПЛА', icon: Camera },
    { to: '/analysis', label: 'Анализ БПЛА', icon: ScanLine },
    { to: '/cadastre', label: 'Кадастровая карта', icon: MapIcon },
    { to: '/reports', label: 'Отчёты', icon: FileText },
  ]

  return (
    <>
      <div className={`sidebar-overlay ${open ? 'is-open' : ''}`} onClick={onClose} />
      <aside className={`sidebar ${open ? 'is-open' : ''}`}>
        <div className="sidebar-top">
          <Logo />
          <button className="icon-btn sidebar-close" onClick={onClose} aria-label="Закрыть меню"><X size={18} /></button>
        </div>

        <div className="sidebar-scroll">
          <div className="sidebar-section-label">Управление</div>
          <nav className="side-nav">
            {mainNav.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end}
                className={({ isActive }) => `side-link ${isActive ? 'active' : ''}`} onClick={onClose}>
                <item.icon size={17} strokeWidth={1.8} />
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>

          <div className="sidebar-section-label">Задача БПЛА</div>
          <nav className="side-nav">
            {projects.map((p) => (
              <NavLink key={p.num} to={`/project/${p.num}`}
                className={({ isActive }) => `side-link side-link--project ${isActive || location.pathname.includes(`/project/${p.num}`) ? 'active' : ''}`}
                style={{ ['--accent' as string]: p.accent }} onClick={onClose}>
                <span className="project-dot" />
                <span className="side-link-text"><small>{p.code}</small>{p.short}</span>
              </NavLink>
            ))}
          </nav>

          {activeProject && (
            <>
              <div className="sidebar-section-label">Разделы проекта</div>
              <nav className="side-nav side-nav--sub">
                {[
                  { to: `/project/${activeProject.num}`, label: 'Обзор', end: true },
                  { to: '/media', label: 'Съёмка БПЛА' },
                  { to: '/analysis', label: 'Анализ БПЛА' },
                  { to: '/cadastre', label: 'Кадастровая карта' },
                  { to: `/project/${activeProject.num}/map`, label: 'Карта участков' },
                  { to: `/project/${activeProject.num}/compare`, label: 'Сравнение снимков' },
                  { to: `/project/${activeProject.num}/findings`, label: 'Находки' },
                ].map((item) => (
                  <NavLink key={item.to} to={item.to} end={item.end}
                    className={({ isActive }) => `side-link ${isActive ? 'active' : ''}`} onClick={onClose}>
                    <ChevronRight size={14} />
                    <span>{item.label}</span>
                  </NavLink>
                ))}
              </nav>
            </>
          )}
        </div>

        <div className="sidebar-bottom">
          <div className="side-status-card">
            <div className="side-status-row"><span className="live-dot" /><span>БПЛА в воздухе</span><strong>1</strong></div>
            <div className="side-status-row"><Radio size={14} /><span>Обработка снимков</span><strong>1</strong></div>
            <div className="side-status-bar"><div style={{ width: '68%' }} /></div>
            <div className="side-status-foot">Загрузка серверов 68%</div>
          </div>
          <div className="side-user">
            <div className="avatar">АК</div>
            <div className="side-user-info"><strong>Алексей Ковалёв</strong><span>Студенческая команда</span></div>
            <button className="icon-btn" title="Настройки"><Settings size={16} /></button>
            <button className="icon-btn" title="Выйти"><LogOut size={16} /></button>
          </div>
        </div>
      </aside>
      <div className="mobile-page-label"><Logo compact /><span>Аэроконтроль · UAV CV lab</span></div>
    </>
  )
}

export function Topbar({ onMenu }: { onMenu: () => void }) {
  return (
    <header className="topbar">
      <div className="topbar-left">
        <button className="icon-btn menu-btn" onClick={onMenu} aria-label="Открыть меню">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
        </button>
        <div className="topbar-date">
          <span>Понедельник, 30 ноября 2026</span>
          <span className="topbar-divider" />
          <span className="topbar-live"><span className="live-dot" /> Система активна</span>
        </div>
      </div>
      <div className="topbar-right">
        <label className="global-search"><Search size={17} /><input placeholder="Поиск по участкам, классам, находкам..." /><kbd>⌘ K</kbd></label>
        <span className="topbar-role"><CircleHelp size={14} /> Куратор: «Дрон-гараж»</span>
        <button className="icon-btn topbar-icon" title="Уведомления"><Bell size={19} /><span className="notification-dot" /></button>
        <button className="topbar-profile"><div className="avatar">АК</div><span>Алексей К.</span><ChevronDown size={15} /></button>
      </div>
    </header>
  )
}

/* ───────────────────────── UI ───────────────────────── */

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="page-header">
      <div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  )
}

export function Card({ children, className = '', style }: { children: ReactNode; className?: string; style?: React.CSSProperties }) {
  return <section className={`card ${className}`} style={style}>{children}</section>
}

export function CardHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="card-header">
      <div><h3>{title}</h3>{subtitle && <p>{subtitle}</p>}</div>
      {action}
    </div>
  )
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'danger' | 'warning' | 'info' | 'success' | 'neutral' | 'accent' }) {
  return <span className={`badge badge--${tone}`}><span className="badge-dot" />{children}</span>
}

export function StatusBadge({ status }: { status: FindingStatus }) {
  const meta = statusMeta[status]
  return <Badge tone={meta.tone}>{meta.label}</Badge>
}

export function SourceTag({ children = 'из Excel' }: { children?: ReactNode }) {
  return <span className="source-tag">{children}</span>
}

export function Progress({ value, color = '#0ea5a4', thin = false }: { value: number; color?: string; thin?: boolean }) {
  return <div className={`progress ${thin ? 'progress--thin' : ''}`}><div style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color }} /></div>
}

export function ExpandableText({ text, limit = 320 }: { text: string; limit?: number }) {
  const [open, setOpen] = useState(false)
  const paragraphs = text.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
  const short = text.length > limit && !open
  const shown = short ? text.slice(0, limit).trimEnd() + '…' : text
  return (
    <div className="expandable">
      <p>{shown}</p>
      {text.length > limit && (
        <button className="text-btn" onClick={() => setOpen((v) => !v)}>{open ? 'Свернуть' : `Показать полностью (${paragraphs.length} п.)`}</button>
      )}
    </div>
  )
}

export function KeyValueList({ items }: { items: { key: string; value: string }[] }) {
  return (
    <div className="kv-list">
      {items.filter((i) => i.key || i.value).map((i, idx) => (
        <div className="kv-row" key={idx}>
          {i.key && <span className="kv-key">{i.key}</span>}
          <span className="kv-value">{i.value}</span>
        </div>
      ))}
    </div>
  )
}

export function BulletList({ items, numbered = false }: { items: string[]; numbered?: boolean }) {
  return (
    <ol className={`bullet-list ${numbered ? 'bullet-list--numbered' : ''}`}>
      {items.map((item, i) => <li key={i}><span className="bullet-mark">{numbered ? i + 1 : '•'}</span><span>{item}</span></li>)}
    </ol>
  )
}

export function BarChart({ data }: { data: { label: string; value: number; secondary?: number }[] }) {
  const max = Math.max(...data.map((d) => Math.max(d.value, d.secondary ?? 0)), 1)
  return (
    <div className="bar-chart">
      <div className="bar-chart-grid"><span /><span /><span /><span /></div>
      <div className="bar-chart-bars">
        {data.map((d) => (
          <div className="bar-group" key={d.label}>
            <div className="bar-pair">
              <div className="bar bar--main" style={{ height: `${(d.value / max) * 100}%` }} title={String(d.value)} />
              {d.secondary !== undefined && <div className="bar bar--accent" style={{ height: `${(d.secondary / max) * 100}%` }} title={String(d.secondary)} />}
            </div>
            <span className="bar-label">{d.label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export function DonutChart({ segments, centerValue, centerLabel }: { segments: { value: number; color: string; label: string }[]; centerValue: string; centerLabel: string }) {
  let offset = 0
  const circumference = 2 * Math.PI * 54
  return (
    <div className="donut-wrap">
      <svg viewBox="0 0 140 140" className="donut">
        <circle cx="70" cy="70" r="54" fill="none" stroke="#edf1f4" strokeWidth="15" />
        {segments.map((s) => {
          const length = (s.value / 100) * circumference
          const el = <circle key={s.label} cx="70" cy="70" r="54" fill="none" stroke={s.color} strokeWidth="15" strokeDasharray={`${Math.max(0, length - 3)} ${circumference - length + 3}`} strokeDashoffset={-offset} strokeLinecap="round" transform="rotate(-90 70 70)" />
          offset += length
          return el
        })}
      </svg>
      <div className="donut-center"><strong>{centerValue}</strong><span>{centerLabel}</span></div>
      <div className="donut-legend">{segments.map((s) => <div key={s.label}><span style={{ background: s.color }} />{s.label}<strong>{s.value}%</strong></div>)}</div>
    </div>
  )
}

export function Sparkline({ points, color = '#0ea5a4' }: { points: number[]; color?: string }) {
  const max = Math.max(...points)
  const min = Math.min(...points)
  const range = max - min || 1
  const coords = points.map((p, i) => `${(i / (points.length - 1)) * 100},${34 - ((p - min) / range) * 28}`).join(' ')
  return <svg viewBox="0 0 100 38" preserveAspectRatio="none" className="sparkline"><polyline points={coords} fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" /></svg>
}

export function QuickLink({ to, label }: { to: string; label: string }) {
  return <Link to={to} className="quick-link">{label}<ChevronRight size={15} /></Link>
}

export function EmptyRow({ colSpan, text }: { colSpan: number; text: string }) {
  return <tr><td colSpan={colSpan} className="empty-row">{text}</td></tr>
}

export function EmptyState({ icon, title, text }: { icon?: ReactNode; title: string; text?: string }) {
  return (
    <div className="empty-state">
      {icon && <div className="empty-state-icon">{icon}</div>}
      <strong>{title}</strong>
      {text && <span>{text}</span>}
    </div>
  )
}

export function PageFooter() {
  return (
    <footer className="page-footer">
      <span>© 2026 Аэроконтроль · Данные сформированы из файла «Задачи_БПЛА_CV_датасеты.xlsx»</span>
      <span><ShieldCheck size={14} /> Обучение и техническая проверка прототипов</span>
    </footer>
  )
}

export function DroneIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="9" width="6" height="6" rx="1.5" />
      <path d="M9 10.5H5.5a1.5 1.5 0 0 1-1.5-1.5V7M15 10.5h3.5A1.5 1.5 0 0 0 20 9V7M9 13.5H5.5A1.5 1.5 0 0 0 4 15v2M15 13.5h3.5a1.5 1.5 0 0 1 1.5 1.5v2" />
      <path d="M2 5.5h5M17 5.5h5M2 18.5h5M17 18.5h5M10.5 9V7.5h3V9" />
    </svg>
  )
}

export function AlertIcon({ size = 16 }: { size?: number }) {
  return <AlertTriangle size={size} />
}

export function MapIconComponent({ size = 16 }: { size?: number }) {
  return <MapIcon size={size} />
}

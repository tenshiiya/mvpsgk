import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowDown, ArrowUp, ChevronDown, ChevronLeft, ChevronRight, Download, Filter, Plus, Search, SlidersHorizontal } from 'lucide-react'
import { Card, EmptyRow, PageFooter, PageHeader, StatusBadge } from '../components'
import { effectiveStatus, getFindings, statusMeta, type FindingStatus } from '../findings'
import { getProject } from '../projectData'
import { useToast } from '../toast'

type SortKey = 'date' | 'area' | 'confidence'

/** Даты в реестре хранятся как ДД.ММ.ГГГГ — для сортировки нужен ISO-вид. */
function parseDate(value: string): string {
  const match = value.match(/^(\d{2})\.(\d{2})\.(\d{4})$/)
  return match ? `${match[3]}-${match[2]}-${match[1]}` : value
}

const statuses: ('all' | FindingStatus)[] = ['all', 'new', 'review', 'confirmed', 'rejected', 'closed']
const pageSize = 6

export default function Findings() {
  const { id } = useParams()
  const project = getProject(id)
  const navigate = useNavigate()
  const toast = useToast()
  const all = getFindings(project.num)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<'all' | FindingStatus>('all')
  const [classCode, setClassCode] = useState('all')
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({ key: 'date', dir: 'desc' })
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<string[]>([])

  const filtered = useMemo(() => {
    const list = all.filter((f) => {
      const q = query.toLowerCase()
      return (!q || [f.id, f.title, f.plot, f.cadastral, f.className].some((s) => s.toLowerCase().includes(q))) &&
        (status === 'all' || effectiveStatus(f) === status) &&
        (classCode === 'all' || f.code === classCode)
    })
    return [...list].sort((a, b) => {
      const m = sort.dir === 'asc' ? 1 : -1
      if (sort.key === 'area') return (a.area - b.area) * m
      if (sort.key === 'confidence') return (a.confidence - b.confidence) * m
      const dateA = parseDate(a.date)
      const dateB = parseDate(b.date)
      return dateA.localeCompare(dateB) * m || a.time.localeCompare(b.time) * m
    })
  }, [all, query, status, classCode, sort])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const rows = filtered.slice((page - 1) * pageSize, page * pageSize)
  const allChecked = rows.length > 0 && rows.every((r) => selected.includes(r.id))
  const counts = Object.fromEntries(statuses.map((s) => [s, s === 'all' ? all.length : all.filter((f) => effectiveStatus(f) === s).length])) as Record<'all' | FindingStatus, number>

  const toggleSort = (key: SortKey) => { setSort((s) => ({ key, dir: s.key === key && s.dir === 'desc' ? 'asc' : 'desc' })); setPage(1) }
  const toggleRow = (fid: string) => setSelected((s) => s.includes(fid) ? s.filter((x) => x !== fid) : [...s, fid])
  const toggleAll = () => setSelected((s) => allChecked ? s.filter((fid) => !rows.some((r) => r.id === fid)) : [...new Set([...s, ...rows.map((r) => r.id)])])

  function SortIcon({ column }: { column: SortKey }) {
    if (sort.key !== column) return <ChevronDown size={13} className="sort-idle" />
    return sort.dir === 'asc' ? <ArrowUp size={13} /> : <ArrowDown size={13} />
  }

  function exportGeoJSON() {
    const features = all.map((f) => {
      const match = f.coords.match(/([\d.]+)°\s*N,\s*([\d.]+)°\s*E/)
      const lon = match ? Number(match[2]) : 41.6
      const lat = match ? Number(match[1]) : 45.1
      return {
        type: 'Feature' as const,
        geometry: { type: 'Point' as const, coordinates: [lon, lat] },
        properties: {
          id: f.id,
          class: f.code,
          className: f.className,
          title: f.title,
          plot: f.plot,
          cadastral: f.cadastral,
          areaM2: f.area,
          confidence: f.confidence,
          status: effectiveStatus(f),
          detectedAt: `${f.date} ${f.time}`,
          sensor: f.sensor,
        },
      }
    })
    const blob = new Blob([JSON.stringify({ type: 'FeatureCollection', features }, null, 2)], { type: 'application/geo+json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `aerokontrol-task01-findings-${new Date().toISOString().slice(0, 10)}.geojson`
    link.click()
    URL.revokeObjectURL(url)
    toast(`Экспортировано находок: ${features.length}`)
  }

  return (
    <div className="page" style={{ ['--accent' as string]: project.accent }}>
      <PageHeader
        title={`Находки · ${project.short}`}
        subtitle={`${project.code} · реестр объектов, выявленных моделью на ортофотопланах`}
        actions={
          <>
            <button className="btn btn--ghost" onClick={exportGeoJSON}><Download size={16} /> Экспорт GeoJSON</button>
            <button className="btn btn--primary"><Plus size={17} /> Новая находка</button>
          </>
        }
      />

      <div className="violation-summary">
        {(['all', 'new', 'review', 'confirmed'] as const).map((s) => (
          <button key={s} className={`summary-tile ${status === s ? 'active' : ''}`} onClick={() => { setStatus(s); setPage(1) }}>
            <span className="summary-dot" style={{ background: s === 'all' ? '#1d3b52' : s === 'new' ? '#ef4444' : s === 'review' ? '#f59e0b' : '#0ea5a4' }} />
            <span className="summary-label">{s === 'all' ? 'Все находки' : statusMeta[s].label}</span>
            <strong>{counts[s]}</strong>
          </button>
        ))}
      </div>

      <Card className="table-card">
        <div className="table-toolbar">
          <label className="table-search"><Search size={17} /><input value={query} onChange={(e) => { setQuery(e.target.value); setPage(1) }} placeholder="Поиск по номеру, участку, классу..." /></label>
          <div className="table-filters">
            <div className="select-wrap select-wrap--sm"><Filter size={15} /><select value={classCode} onChange={(e) => { setClassCode(e.target.value); setPage(1) }}><option value="all">Все классы</option>{project.classes.map((c) => <option key={c.code} value={c.code}>{c.code}</option>)}</select><ChevronDown size={14} /></div>
            <div className="select-wrap select-wrap--sm"><select value={status} onChange={(e) => { setStatus(e.target.value as typeof status); setPage(1) }}>{statuses.map((s) => <option key={s} value={s}>{s === 'all' ? 'Все статусы' : statusMeta[s].label}</option>)}</select><ChevronDown size={14} /></div>
            <button className="btn btn--ghost btn--small"><SlidersHorizontal size={15} /> Фильтры</button>
          </div>
        </div>

        {selected.length > 0 && (
          <div className="bulk-bar"><span>Выбрано: <strong>{selected.length}</strong></span><button className="btn btn--ghost btn--small">В работу</button><button className="btn btn--ghost btn--small">Экспорт</button><button className="btn btn--ghost btn--small" onClick={() => setSelected([])}>Снять выделение</button></div>
        )}

        <div className="table-scroll">
          <table className="data-table">
            <thead><tr>
              <th className="check-col"><input type="checkbox" checked={allChecked} onChange={toggleAll} /></th>
              <th>№</th><th>Класс</th><th>Объект / участок</th>
              <th onClick={() => toggleSort('date')} className="sortable">Дата <SortIcon column="date" /></th>
              <th onClick={() => toggleSort('area')} className="sortable">Площадь <SortIcon column="area" /></th>
              <th onClick={() => toggleSort('confidence')} className="sortable">Уверенность <SortIcon column="confidence" /></th>
              <th>Статус</th><th />
            </tr></thead>
            <tbody>
              {rows.length === 0 && <EmptyRow colSpan={9} text="По заданным фильтрам находки не найдены" />}
              {rows.map((f) => (
                <tr key={f.id} onClick={() => navigate(`/project/${project.num}/findings/${f.id}`)} className={selected.includes(f.id) ? 'row-selected' : ''}>
                  <td className="check-col" onClick={(e) => e.stopPropagation()}><input type="checkbox" checked={selected.includes(f.id)} onChange={() => toggleRow(f.id)} /></td>
                  <td><span className="case-id">{f.id}</span></td>
                  <td><span className="class-tag" style={{ background: project.soft, color: project.accent }}>{f.code}</span><div className="cell-sub">{f.className}</div></td>
                  <td><div className="cell-title">{f.title}</div><div className="cell-sub">{f.plot} · {f.district}</div></td>
                  <td>{f.date}</td>
                  <td><strong>{f.area.toFixed(1)} м²</strong>{f.extra && <div className="cell-sub">{f.extra}</div>}</td>
                  <td><div className="confidence-cell"><div className="progress progress--thin"><div style={{ width: `${f.confidence}%`, background: f.confidence >= 85 ? '#22c55e' : f.confidence >= 70 ? '#f59e0b' : '#ef4444' }} /></div><span>{f.confidence}%</span></div></td>
                  <td><StatusBadge status={effectiveStatus(f)} /></td>
                  <td><ChevronRight size={16} className="row-arrow" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="table-footer">
          <span>Показано {filtered.length === 0 ? 0 : (page - 1) * pageSize + 1}–{Math.min(page * pageSize, filtered.length)} из {filtered.length} находок</span>
          <div className="pagination">
            <button disabled={page === 1} onClick={() => setPage((p) => p - 1)}><ChevronLeft size={16} /></button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => <button key={n} className={n === page ? 'active' : ''} onClick={() => setPage(n)}>{n}</button>)}
            <button disabled={page === totalPages} onClick={() => setPage((p) => p + 1)}><ChevronRight size={16} /></button>
          </div>
        </div>
      </Card>
      <PageFooter />
    </div>
  )
}

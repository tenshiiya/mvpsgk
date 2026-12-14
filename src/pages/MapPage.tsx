import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ChevronRight,
  Crosshair,
  Layers3,
  LocateFixed,
  Maximize2,
  Minus,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { Card, DroneIcon, PageFooter, PageHeader } from '../components'
import { plots, violations, type Plot } from '../data'

type LayerKey = 'imagery' | 'bounds' | 'changes' | 'routes'
const layerList: { key: LayerKey; label: string; hint: string }[] = [
  { key: 'imagery', label: 'Снимок БПЛА', hint: 'Ортофотоплан 2 см/пикс' },
  { key: 'bounds', label: 'Границы участков', hint: 'Кадастровые границы' },
  { key: 'changes', label: 'Обнаруженные изменения', hint: '8 объектов' },
  { key: 'routes', label: 'Маршруты полёта', hint: '3 активных маршрута' },
]

const statusColor: Record<Plot['status'], string> = {
  clear: '#34d399',
  attention: '#fbbf24',
  violation: '#fb7185',
}

const statusLabel: Record<Plot['status'], string> = {
  clear: 'Без нарушений',
  attention: 'Требует внимания',
  violation: 'Нарушение',
}

export default function MapPage() {
  const navigate = useNavigate()
  const [selectedId, setSelectedId] = useState<string>('p1')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'all' | Plot['status']>('all')
  const [layers, setLayers] = useState<Record<LayerKey, boolean>>({
    imagery: true, bounds: true, changes: true, routes: true,
  })
  const [zoom, setZoom] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null)

  const filtered = useMemo(
    () => plots.filter((p) =>
      (filter === 'all' || p.status === filter) &&
      (p.name.toLowerCase().includes(query.toLowerCase()) || p.cadastral.includes(query)),
    ),
    [query, filter],
  )
  const selected = plots.find((p) => p.id === selectedId) ?? plots[0]
  const related = violations.find((v) => v.cadastral === selected.cadastral)

  const toggleLayer = (key: LayerKey) => setLayers((prev) => ({ ...prev, [key]: !prev[key] }))
  const onMouseDown = (e: React.MouseEvent) => {
    drag.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y }
  }
  const onMouseMove = (e: React.MouseEvent) => {
    if (!drag.current) return
    setOffset({ x: drag.current.ox + (e.clientX - drag.current.x), y: drag.current.oy + (e.clientY - drag.current.y) })
  }
  const onMouseUp = () => { drag.current = null }

  return (
    <div className="page page--map">
      <PageHeader
        title="Карта участков"
        subtitle="Интерактивная карта территорий с данными БПЛА, границами и выявленными изменениями"
        actions={
          <>
            <button className="btn btn--ghost"><SlidersHorizontal size={16} /> Настройки слоёв</button>
            <button className="btn btn--primary"><Plus size={17} /> Добавить участок</button>
          </>
        }
      />

      <div className="map-layout">
        <Card className="map-sidebar">
          <div className="map-sidebar-head">
            <h3><Layers3 size={17} /> Слои карты</h3>
            <button className="icon-btn"><X size={16} /></button>
          </div>
          <label className="map-search">
            <Search size={16} />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Найти участок или кадастр" />
          </label>
          <div className="filter-chips">
            {([
              ['all', 'Все'], ['violation', 'Нарушения'], ['attention', 'Внимание'], ['clear', 'Чисто'],
            ] as const).map(([key, label]) => (
              <button key={key} className={`chip ${filter === key ? 'active' : ''}`} onClick={() => setFilter(key)}>{label}</button>
            ))}
          </div>
          <div className="layer-list">
            {layerList.map((l) => (
              <label className="layer-item" key={l.key}>
                <input type="checkbox" checked={layers[l.key]} onChange={() => toggleLayer(l.key)} />
                <span className="switch" />
                <span className="layer-text"><strong>{l.label}</strong><small>{l.hint}</small></span>
              </label>
            ))}
          </div>
          <div className="map-sidebar-divider" />
          <div className="map-sidebar-head"><h3>Участки <span className="count-pill">{filtered.length}</span></h3></div>
          <div className="plot-list">
            {filtered.map((p) => (
              <button
                key={p.id}
                className={`plot-item ${p.id === selectedId ? 'selected' : ''}`}
                onClick={() => setSelectedId(p.id)}
              >
                <span className="plot-color" style={{ background: statusColor[p.status] }} />
                <span className="plot-item-info"><strong>{p.name}</strong><small>{p.cadastral}</small></span>
                <span className="plot-area">{p.area.toFixed(2)} га</span>
              </button>
            ))}
            {filtered.length === 0 && <div className="plot-empty">Ничего не найдено</div>}
          </div>
        </Card>

        <div className="map-main">
          <div
            className="map-canvas"
            onMouseDown={onMouseDown}
            onMouseMove={onMouseMove}
            onMouseUp={onMouseUp}
            onMouseLeave={onMouseUp}
          >
            <svg viewBox="0 0 860 620" preserveAspectRatio="xMidYMid slice"
              style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})` }}>
              <defs>
                <linearGradient id="mapBg" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#5c7747" />
                  <stop offset="100%" stopColor="#35513b" />
                </linearGradient>
                <pattern id="mapGrid" width="42" height="42" patternUnits="userSpaceOnUse">
                  <path d="M42 0H0V42" fill="none" stroke="#fff" strokeWidth=".5" opacity=".16" />
                </pattern>
                <pattern id="fieldLines" width="13" height="13" patternUnits="userSpaceOnUse" patternTransform="rotate(24)">
                  <rect width="13" height="13" fill="#799359" />
                  <path d="M0 0h2v13H0z" fill="#5f7d49" opacity=".6" />
                </pattern>
                <filter id="mapNoise">
                  <feTurbulence type="fractalNoise" baseFrequency=".65" numOctaves="3" stitchTiles="stitch" />
                  <feColorMatrix type="saturate" values="0" />
                  <feComponentTransfer><feFuncA type="linear" slope=".11" /></feComponentTransfer>
                </filter>
              </defs>

              {layers.imagery && (
                <g>
                  <rect width="860" height="620" fill="url(#mapBg)" />
                  <path d="M0 0H860V140L660 176L380 130L0 190Z" fill="url(#fieldLines)" opacity=".85" />
                  <path d="M0 470L200 440L440 490L860 450V620H0Z" fill="#46653a" />
                  <path d="M0 190L380 130L660 176L860 140V450L440 490L200 440L0 470Z" fill="#8f835d" opacity=".75" />
                  {[[60,90],[110,120],[160,80],[210,110],[260,70],[310,100],[360,66],[410,104],[470,72],[520,112],[580,74],[640,108],[700,68],[760,110],[820,76],
                    [60,560],[120,580],[180,548],[240,582],[300,556],[360,584],[420,552],[480,580],[540,550],[600,582],[660,556],[720,584],[780,552],[840,580]].map(([x, y], i) => (
                    <circle key={i} cx={x} cy={y} r={11 + (i % 3) * 3} fill={i % 2 ? '#2f4d30' : '#3a5b36'} opacity=".95" />
                  ))}
                  <path d="M-20 330C140 290 300 340 440 300S700 280 880 320" stroke="#5b605b" strokeWidth="30" fill="none" opacity=".7" />
                  <path d="M-20 330C140 290 300 340 440 300S700 280 880 320" stroke="#9a9d92" strokeWidth="23" fill="none" />
                  <path d="M-20 330C140 290 300 340 440 300S700 280 880 320" stroke="#ece7cf" strokeWidth="1.5" strokeDasharray="12 14" fill="none" />
                  <path d="M0 0H860V620H0Z" fill="url(#mapGrid)" />
                  <rect width="860" height="620" filter="url(#mapNoise)" opacity=".55" />
                </g>
              )}

              {!layers.imagery && <rect width="860" height="620" fill="#14232c" />}

              {layers.bounds && plots.map((p) => (
                <g key={p.id} className="plot-shape" onClick={() => setSelectedId(p.id)}>
                  <rect x={p.x} y={p.y} width={p.w} height={p.h} rx="3"
                    fill={statusColor[p.status]} fillOpacity={p.id === selectedId ? '.24' : '.12'}
                    stroke={p.id === selectedId ? '#fff' : statusColor[p.status]}
                    strokeWidth={p.id === selectedId ? '2.6' : '1.6'} />
                  <rect x={p.x + 5} y={p.y + 5} width={p.w - 10} height={p.h - 10} rx="2"
                    fill="none" stroke="#fff" strokeWidth=".7" strokeDasharray="4 4" opacity=".45" />
                  <g transform={`translate(${p.labelX - 30} ${p.labelY - 11})`}>
                    <rect x="-6" y="-13" width="74" height="20" rx="4" fill="#0b1725" opacity=".8" />
                    <text x="31" y="1" textAnchor="middle" fill="#fff" fontSize="10" fontFamily="Arial, sans-serif" fontWeight="600">{p.name}</text>
                  </g>
                </g>
              ))}

              {layers.changes && [
                { x: 196, y: 155, n: 'AR-2026-0148' },
                { x: 404, y: 165, n: 'AR-2026-0147' },
                { x: 585, y: 185, n: 'AR-2026-0146' },
                { x: 216, y: 314, n: 'AR-2026-0145' },
                { x: 600, y: 520, n: 'AR-2026-0140' },
              ].map((m) => (
                <g key={m.n} onClick={() => setSelectedId('p1')} className="map-marker">
                  <circle cx={m.x} cy={m.y} r="15" fill="#ef4444" opacity=".18" className="pulse-ring" />
                  <circle cx={m.x} cy={m.y} r="8" fill="#ef4444" stroke="#fff" strokeWidth="2" />
                  <path d={`M${m.x - 3} ${m.y} h6 M${m.x} ${m.y - 3} v6`} stroke="#fff" strokeWidth="1.4" />
                </g>
              ))}

              {layers.routes && (
                <g>
                  <path d="M60 540 180 420 300 450 410 330 560 360 700 230 800 150" fill="none" stroke="#2dd4bf" strokeWidth="2" strokeDasharray="8 8" className="route-dash" />
                  <g transform="translate(410 330)"><circle r="13" fill="#2dd4bf" opacity=".2" /><circle r="5" fill="#2dd4bf" stroke="#fff" strokeWidth="1.5" /></g>
                  <g transform="translate(700 230)">
                    <circle r="18" fill="#0ea5a4" opacity=".18" />
                    <path d="M-7 0 0-7 7 0 0 7Z" fill="#0ea5a4" stroke="#fff" strokeWidth="1.5" />
                  </g>
                </g>
              )}
            </svg>

            <div className="map-controls">
              <button onClick={() => setZoom((z) => Math.min(2, +(z + 0.2).toFixed(2)))} title="Приблизить"><Plus size={17} /></button>
              <button onClick={() => setZoom((z) => Math.max(0.8, +(z - 0.2).toFixed(2)))} title="Отдалить"><Minus size={17} /></button>
              <button onClick={() => { setZoom(1); setOffset({ x: 0, y: 0 }) }} title="Сбросить"><Maximize2 size={16} /></button>
              <button title="Моё местоположение"><LocateFixed size={17} /></button>
            </div>
            <div className="map-top-chips">
              <span className="map-chip"><span className="live-dot" /> Облёт выполняется</span>
              <span className="map-chip"><Crosshair size={13} /> 55.431204° N, 37.782611° E</span>
            </div>
            <div className="map-scale"><span /> 200 м</div>
            <div className="map-zoom-label">Масштаб {Math.round(zoom * 2000)} : 1 000</div>
          </div>

          <Card className="map-selected">
            <div className="selected-head">
              <div>
                <span className="selected-kicker">Выбранный участок</span>
                <h3>{selected.name}</h3>
              </div>
              <span className="badge" style={{ color: statusColor[selected.status], background: `${statusColor[selected.status]}1f` }}>
                <span className="badge-dot" style={{ background: statusColor[selected.status] }} />{statusLabel[selected.status]}
              </span>
            </div>
            <div className="selected-grid">
              <div><span>Кадастровый номер</span><strong>{selected.cadastral}</strong></div>
              <div><span>Площадь</span><strong>{selected.area.toFixed(2)} га</strong></div>
              <div><span>Собственник</span><strong>{selected.owner}</strong></div>
              <div><span>Последний облёт</span><strong>{selected.lastFlight}</strong></div>
              <div><span>Координаты</span><strong>55.4312° N, 37.7826° E</strong></div>
              <div><span>Разрешение</span><strong>2 см / пиксель</strong></div>
            </div>
            {related && (
              <div className="selected-alert">
                <div>
                  <strong>Обнаружено изменение</strong>
                  <span>{related.title} · {related.area} м²</span>
                </div>
                <button className="btn btn--small btn--primary" onClick={() => navigate(`/violations/${related.id}`)}>
                  Открыть дело <ChevronRight size={15} />
                </button>
              </div>
            )}
            <div className="selected-actions">
              <button className="btn btn--ghost btn--small"><DroneIcon size={15} /> Назначить облёт</button>
              <button className="btn btn--ghost btn--small"><Layers3 size={15} /> Слои и снимки</button>
            </div>
          </Card>
        </div>
      </div>
      <PageFooter />
    </div>
  )
}

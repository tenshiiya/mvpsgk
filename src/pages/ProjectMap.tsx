import { useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChevronRight, Crosshair, Layers3, LocateFixed, Maximize2, Minus, Plus, Search, SlidersHorizontal } from 'lucide-react'
import { Card, PageFooter, PageHeader, SourceTag } from '../components'
import { getFindings } from '../findings'
import { getProject } from '../projectData'
import { mapAreas } from '../findings'
import type { MapArea } from '../findings'

const stateColor: Record<MapArea['state'], string> = { alert: '#fb7185', watch: '#fbbf24', clear: '#4ade80' }
const stateLabel: Record<MapArea['state'], string> = { alert: 'Нарушение', watch: 'Внимание', clear: 'Без замечаний' }

type LayerKey = 'imagery' | 'bounds' | 'findings' | 'route'

function MapBackdrop({ projectNum }: { projectNum: string }) {
  const id = `mb-${projectNum}`
  return (
    <defs>
      <pattern id={`${id}-grid`} width="42" height="42" patternUnits="userSpaceOnUse"><path d="M42 0H0V42" fill="none" stroke="#fff" strokeWidth=".5" opacity=".16" /></pattern>
      <pattern id={`${id}-rows`} width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(14)"><rect width="14" height="14" fill="#8aa355" /><path d="M0 0h3v14H0z" fill="#6f8a45" opacity=".6" /></pattern>
      <linearGradient id={`${id}-soil`} x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#7a8b57" /><stop offset="100%" stopColor="#4c643d" /></linearGradient>
      <filter id={`${id}-noise`}><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="3" /><feColorMatrix type="saturate" values="0" /><feComponentTransfer><feFuncA type="linear" slope=".1" /></feComponentTransfer></filter>
    </defs>
  )
}

export default function ProjectMap() {
  const { id } = useParams()
  const project = getProject(id)
  const areas = mapAreas[project.num] ?? mapAreas['1']
  const projectFindings = getFindings(project.num)
  const [selected, setSelected] = useState(areas[0].id)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'all' | MapArea['state']>('all')
  const [layers, setLayers] = useState<Record<LayerKey, boolean>>({ imagery: true, bounds: true, findings: true, route: true })
  const [zoom, setZoom] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null)

  const visible = useMemo(() => areas.filter((a) =>
    (filter === 'all' || a.state === filter) &&
    (a.name.toLowerCase().includes(query.toLowerCase()) || a.meta.toLowerCase().includes(query.toLowerCase())),
  ), [areas, filter, query])
  const current = areas.find((a) => a.id === selected) ?? areas[0]
  const related = projectFindings.filter((f) => f.plot.includes(current.name.split(',')[0]) || f.plot === current.name).slice(0, 3)

  const onDown = (e: React.MouseEvent) => { drag.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y } }
  const onMove = (e: React.MouseEvent) => { if (drag.current) setOffset({ x: drag.current.ox + e.clientX - drag.current.x, y: drag.current.oy + e.clientY - drag.current.y }) }
  const onUp = () => { drag.current = null }

  const layerItems: { key: LayerKey; label: string; hint: string }[] = [
    { key: 'imagery', label: 'Ортофотоплан', hint: 'RGB · 2–4 см/пикс' },
    { key: 'bounds', label: 'Границы объектов', hint: 'кадастр / кварталы' },
    { key: 'findings', label: 'Находки модели', hint: `${projectFindings.length} объектов` },
    { key: 'route', label: 'Маршрут БПЛА', hint: '3 активных маршрута' },
  ]

  return (
    <div className="page page--map" style={{ ['--accent' as string]: project.accent }}>
      <PageHeader
        title={`Карта · ${project.short}`}
        subtitle={`${project.code} · объекты, контуры и результаты детекции по данным БПЛА`}
        actions={
          <>
            <Link to={`/project/${project.num}`} className="btn btn--ghost">К обзору проекта</Link>
            <button className="btn btn--primary"><Plus size={17} /> Добавить объект</button>
          </>
        }
      />

      <div className="map-layout">
        <Card className="map-sidebar">
          <div className="map-sidebar-head"><h3><Layers3 size={17} /> Слои карты</h3><button className="icon-btn"><SlidersHorizontal size={16} /></button></div>
          <label className="map-search"><Search size={16} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Найти объект" /></label>
          <div className="filter-chips">
            {([['all', 'Все'], ['alert', 'Нарушения'], ['watch', 'Внимание'], ['clear', 'Чисто']] as const).map(([k, l]) => (
              <button key={k} className={`chip ${filter === k ? 'active' : ''}`} onClick={() => setFilter(k)}>{l}</button>
            ))}
          </div>
          <div className="layer-list">
            {layerItems.map((l) => (
              <label className="layer-item" key={l.key}>
                <input type="checkbox" checked={layers[l.key]} onChange={() => setLayers((s) => ({ ...s, [l.key]: !s[l.key] }))} />
                <span className="switch" />
                <span className="layer-text"><strong>{l.label}</strong><small>{l.hint}</small></span>
              </label>
            ))}
          </div>
          <div className="map-sidebar-divider" />
          <div className="map-sidebar-head"><h3>Объекты <span className="count-pill">{visible.length}</span></h3></div>
          <div className="plot-list">
            {visible.map((a) => (
              <button key={a.id} className={`plot-item ${a.id === selected ? 'selected' : ''}`} onClick={() => setSelected(a.id)}>
                <span className="plot-color" style={{ background: stateColor[a.state] }} />
                <span className="plot-item-info"><strong>{a.name}</strong><small>{a.meta}</small></span>
              </button>
            ))}
            {visible.length === 0 && <div className="plot-empty">Ничего не найдено</div>}
          </div>
        </Card>

        <div className="map-main">
          <div className="map-canvas" onMouseDown={onDown} onMouseMove={onMove} onMouseUp={onUp} onMouseLeave={onUp}>
            <svg viewBox="0 0 860 620" preserveAspectRatio="xMidYMid slice" style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})` }}>
              <MapBackdrop projectNum={project.num} />
              {layers.imagery
                ? <rect width="860" height="620" fill="url(#mb-1-soil)" />
                : <rect width="860" height="620" fill="#14232c" />}
              <rect width="860" height="620" fill={`url(#mb-${project.num}-grid)`} />
              <rect width="860" height="620" filter={`url(#mb-${project.num}-noise)`} opacity=".5" />
              <path d="M-20 330C140 290 300 340 440 300S700 280 880 320" stroke="#c9c3a8" strokeWidth="20" fill="none" opacity=".5" />

              {layers.bounds && areas.map((a) => (
                <g key={a.id} className="plot-shape" onClick={() => setSelected(a.id)}>
                  <rect x={a.x} y={a.y} width={a.w} height={a.h} rx="3" fill={stateColor[a.state]} fillOpacity={a.id === selected ? '.24' : '.12'} stroke={a.id === selected ? '#fff' : stateColor[a.state]} strokeWidth={a.id === selected ? '2.6' : '1.6'} />
                  <rect x={a.x + 5} y={a.y + 5} width={a.w - 10} height={a.h - 10} fill="none" stroke="#fff" strokeWidth=".7" strokeDasharray="4 4" opacity=".4" />
                  <g transform={`translate(${a.x + 8} ${a.y + 20})`}><rect width="96" height="19" rx="4" fill="#0b1725" opacity=".78" /><text x="48" y="13" textAnchor="middle" fill="#fff" fontSize="10" fontFamily="Arial" fontWeight="600">{a.name}</text></g>
                </g>
              ))}

              {layers.findings && projectFindings.slice(0, 8).map((f, i) => {
                const x = 160 + (i % 4) * 185 + (i * 13) % 30
                const y = 150 + Math.floor(i / 4) * 250 + (i * 7) % 40
                const color = f.code === 'building' || f.code === 'construction' ? '#ef4444' : '#fbbf24'
                return (
                  <g key={f.id} className="map-marker" onClick={() => setSelected(areas[i % areas.length].id)}>
                    <circle cx={x} cy={y} r="15" fill={color} opacity=".18" className="pulse-ring" />
                    <circle cx={x} cy={y} r="8" fill={color} stroke="#fff" strokeWidth="2" />
                  </g>
                )
              })}

              {layers.route && (
                <g>
                  <path d="M60 540 180 420 300 450 410 330 560 360 700 230 800 150" fill="none" stroke="#2dd4bf" strokeWidth="2" strokeDasharray="8 8" className="route-dash" />
                  <g transform="translate(700 230)"><circle r="18" fill="#0ea5a4" opacity=".18" /><path d="M-7 0 0-7 7 0 0 7Z" fill="#0ea5a4" stroke="#fff" strokeWidth="1.5" /></g>
                </g>
              )}
            </svg>
            <div className="map-controls">
              <button onClick={() => setZoom((z) => Math.min(2, +(z + .2).toFixed(2)))}><Plus size={17} /></button>
              <button onClick={() => setZoom((z) => Math.max(.8, +(z - .2).toFixed(2)))}><Minus size={17} /></button>
              <button onClick={() => { setZoom(1); setOffset({ x: 0, y: 0 }) }}><Maximize2 size={16} /></button>
              <button><LocateFixed size={17} /></button>
            </div>
            <div className="map-top-chips"><span className="map-chip"><span className="live-dot" /> Облёт выполняется</span><span className="map-chip"><Crosshair size={13} /> 45.1024° N, 41.5981° E</span></div>
            <div className="map-scale"><span /> 200 м</div>
          </div>

          <Card className="map-selected">
            <div className="selected-head">
              <div><span className="selected-kicker">Выбранный объект</span><h3>{current.name}</h3></div>
              <span className="badge" style={{ color: stateColor[current.state], background: `${stateColor[current.state]}1f` }}><span className="badge-dot" style={{ background: stateColor[current.state] }} />{stateLabel[current.state]}</span>
            </div>
            <div className="selected-grid">
              <div><span>Признак</span><strong>{current.meta}</strong></div>
              <div><span>Источник</span><strong>Ортофотоплан БПЛА</strong></div>
              <div><span>Разрешение</span><strong>2–4 см / пикс</strong></div>
              <div><span>Координаты</span><strong>45.1024° N, 41.5981° E</strong></div>
              <div><span>Сенсор</span><strong>{project.inputs.find((i) => i.key.toLowerCase().includes('бпла'))?.value.split('.')[0] ?? 'RGB'}</strong></div>
              <div><span>Проект</span><strong>{project.code}</strong></div>
            </div>
            {related.length > 0 && (
              <div className="selected-alert">
                <div><strong>Связанные находки: {related.length}</strong><span>{related.map((f) => f.className).join(' · ')}</span></div>
                <Link to={`/project/${project.num}/findings/${related[0].id}`} className="btn btn--small btn--primary">Открыть находку <ChevronRight size={15} /></Link>
              </div>
            )}
            <div className="selected-actions"><button className="btn btn--ghost btn--small"><Plus size={15} /> Назначить облёт</button><button className="btn btn--ghost btn--small"><SlidersHorizontal size={15} /> Настройки слоёв</button></div>
            <div className="source-line" style={{ marginTop: 12 }}><SourceTag /> Параметры съёмки взяты из строки «Входные данные» таблицы</div>
          </Card>
        </div>
      </div>
      <PageFooter />
    </div>
  )
}

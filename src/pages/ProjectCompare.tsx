import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeftRight, Check, ChevronDown, CloudUpload, Download, FileImage, Loader2, MoveHorizontal, RotateCcw, ScanLine, SlidersHorizontal, Sparkles, Trash2 } from 'lucide-react'
import { Card, CardHeader, PageFooter, PageHeader, SourceTag } from '../components'
import { getProject } from '../projectData'
import { ProjectScene } from '../scenes'

type Side = 'before' | 'after'

interface Detection { id: number; code: string; type: string; area: string; confidence: number; color: string; left: string; top: string; width: string; height: string }

const detections: Detection[] = [
  { id: 1, code: 'building', type: 'Капитальное строение', area: '84,6 м²', confidence: 96, color: '#ef4444', left: '61%', top: '56%', width: '23%', height: '22%' },
  { id: 2, code: 'construction', type: 'Фундамент / стройка', area: '22,1 м²', confidence: 84, color: '#f59e0b', left: '39%', top: '66%', width: '12%', height: '10%' },
  { id: 3, code: 'fence', type: 'Ограждение', area: '46,3 м²', confidence: 78, color: '#8b5cf6', left: '63%', top: '60%', width: '16%', height: '12%' },
]

function DropZone({ side, url, onFile }: { side: Side; url: string | null; onFile: (side: Side, file: File) => void }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  return (
    <div className={`drop-zone ${over ? 'over' : ''} ${url ? 'has-file' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f?.type.startsWith('image/')) onFile(side, f) }}
      onClick={() => inputRef.current?.click()}>
      <input ref={inputRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(side, f) }} />
      {url ? <><img src={url} alt={side} /><div className="drop-zone-label"><FileImage size={14} /> {side === 'before' ? 'Снимок «До»' : 'Снимок «После»'} · загружен</div></> : (
        <div className="drop-zone-inner">
          <div className="drop-icon"><CloudUpload size={24} /></div>
          <strong>{side === 'before' ? 'Снимок «До»' : 'Снимок «После»'}</strong>
          <span>Перетащите файл или нажмите для выбора</span>
          <small>GeoTIFF, JPG, PNG · до 50 МБ</small>
        </div>
      )}
    </div>
  )
}

export default function ProjectCompare() {
  const { id } = useParams()
  const project = getProject(id)
  const [split, setSplit] = useState(52)
  const [dragging, setDragging] = useState(false)
  const [images, setImages] = useState<Record<Side, string | null>>({ before: null, after: null })
  const [showGrid, setShowGrid] = useState(false)
  const [threshold, setThreshold] = useState(72)
  const [sensitivity, setSensitivity] = useState('Высокая')
  const [analyzing, setAnalyzing] = useState(false)
  const [progress, setProgress] = useState(0)
  const [done, setDone] = useState(false)
  const [selectedDetection, setSelectedDetection] = useState<number | null>(1)
  const frameRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!analyzing) return
    const timer = window.setInterval(() => setProgress((p) => {
      const next = p + 4
      if (next >= 100) { window.clearInterval(timer); setAnalyzing(false); setDone(true); return 100 }
      return next
    }), 55)
    return () => window.clearInterval(timer)
  }, [analyzing])

  const move = (clientX: number) => {
    const rect = frameRef.current?.getBoundingClientRect()
    if (rect) setSplit(Math.max(2, Math.min(98, ((clientX - rect.left) / rect.width) * 100)))
  }
  const onFile = (side: Side, file: File) => { setImages((p) => ({ ...p, [side]: URL.createObjectURL(file) })); setDone(false) }
  const run = () => { setProgress(0); setDone(false); setAnalyzing(true) }

  return (
    <div className="page" style={{ ['--accent' as string]: project.accent, ['--accent-soft' as string]: project.soft }}>
      <PageHeader
        title={`Сравнение снимков · ${project.short}`}
        subtitle={`${project.code} · Сопоставление ортофотопланов двух дат и выявление изменений`}
        actions={
          <>
            <Link to={`/project/${project.num}`} className="btn btn--ghost">К обзору</Link>
            <button className="btn btn--ghost" onClick={() => { setImages({ before: null, after: null }); setDone(false); setProgress(0) }}><RotateCcw size={16} /> Сбросить</button>
            <button className="btn btn--ghost" disabled={!done}><Download size={16} /> Экспорт</button>
            <button className="btn btn--primary" onClick={run} disabled={analyzing}>{analyzing ? <Loader2 size={17} className="spin" /> : <ScanLine size={17} />}{analyzing ? 'Анализ...' : 'Запустить анализ'}</button>
          </>
        }
      />

      <div className="compare-layout">
        <div className="compare-main">
          <div className="upload-row">
            <DropZone side="before" url={images.before} onFile={onFile} />
            <button className="swap-btn" title="Поменять местами"><ArrowLeftRight size={17} /></button>
            <DropZone side="after" url={images.after} onFile={onFile} />
          </div>

          <Card className="compare-card">
            <CardHeader title="Сравнение «до / после»" subtitle="Перетащите разделитель для оценки изменений"
              action={
                <div className="compare-tools">
                  <button className={`tool-btn ${showGrid ? 'active' : ''}`} onClick={() => setShowGrid((v) => !v)} title="Сетка"><SlidersHorizontal size={16} /></button>
                  <span className="tool-separator" />
                  <span className="tool-hint"><MoveHorizontal size={14} /> {split}% / {100 - split}%</span>
                </div>
              } />
            <div className="compare-frame" ref={frameRef}
              onPointerDown={(e) => { setDragging(true); e.currentTarget.setPointerCapture(e.pointerId); move(e.clientX) }}
              onPointerMove={(e) => { if (dragging) move(e.clientX) }} onPointerUp={() => setDragging(false)}>
              <div className="compare-layer compare-layer--after">
                {images.after ? <img src={images.after} alt="После" /> : <ProjectScene variant="after" highlight={false} />}
                {showGrid && <div className="compare-grid" />}
                {done && detections.map((d) => (
                  <div key={d.id} className={`detect-box ${selectedDetection === d.id ? 'selected' : ''}`}
                    style={{ left: d.left, top: d.top, width: d.width, height: d.height, borderColor: d.color }}
                    onClick={(e) => { e.stopPropagation(); setSelectedDetection(d.id) }}>
                    <span style={{ background: d.color }}>{d.confidence}%</span>
                  </div>
                ))}
              </div>
              <div className="compare-layer compare-layer--before" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}>
                {images.before ? <img src={images.before} alt="До" /> : <ProjectScene variant="before" />}
                {showGrid && <div className="compare-grid" />}
              </div>
              <span className="compare-label compare-label--left">ДО · 14.10.2026</span>
              <span className="compare-label compare-label--right">ПОСЛЕ · 28.11.2026</span>
              <div className="compare-divider" style={{ left: `${split}%` }}><span className="compare-handle"><MoveHorizontal size={17} /></span></div>
            </div>
            <div className="compare-meta">
              <div><span>Разрешение</span><strong>{project.inputs.find((i) => i.key.toLowerCase().includes('надир'))?.value.match(/GSD[^\n,]*/)?.[0] ?? '2–4 см/пикс'}</strong></div>
              <div><span>БПЛА</span><strong>DJI Mavic 3 Enterprise RTK</strong></div>
              <div><span>Классов</span><strong>{project.classes.length}</strong></div>
              <div><span>Период</span><strong>45 дней</strong></div>
              <div><span>Источник</span><strong>Ортофотоплан</strong></div>
            </div>
          </Card>
        </div>

        <div className="compare-side">
          <Card className="analysis-card">
            <CardHeader title="Параметры анализа" subtitle="Настройки под задачу" action={<SourceTag />} />
            <div className="analysis-body">
              <div className="slider-field">
                <div className="slider-top"><span>Порог уверенности</span><strong>{threshold}%</strong></div>
                <input type="range" min="30" max="95" value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} />
                <div className="slider-scale"><span>Меньше шума</span><span>Больше находок</span></div>
              </div>
              <label className="select-field"><span>Режим детекции</span><div className="select-wrap"><select value={sensitivity} onChange={(e) => setSensitivity(e.target.value)}><option>Высокая</option><option>Средняя</option><option>Консервативная</option></select><ChevronDown size={15} /></div></label>
              <div className="analysis-options">
                {project.classes.slice(0, 5).map((c, i) => (
                  <label key={c.code}><input type="checkbox" defaultChecked={i < 3} /><span className="checkmark"><Check size={12} /></span> {c.code} — {c.description || c.code}</label>
                ))}
              </div>
              <button className="btn btn--primary btn--block" onClick={run} disabled={analyzing}>{analyzing ? <Loader2 size={17} className="spin" /> : <Sparkles size={17} />}{analyzing ? 'Обработка...' : 'Сравнить снимки'}</button>
              {analyzing && <div className="analysis-progress"><div className="progress"><div style={{ width: `${progress}%` }} /></div><div className="progress-label"><span>{progress < 35 ? 'Выравнивание снимков...' : progress < 70 ? 'Вычисление различий...' : 'Классификация объектов...'}</span><strong>{progress}%</strong></div></div>}
            </div>
          </Card>

          <Card className="results-card">
            <CardHeader title="Результаты детекции" subtitle={done ? `Найдено ${detections.length} изменения` : 'Запустите анализ для получения результатов'} action={done ? <span className="result-count">{detections.length}</span> : undefined} />
            <div className="results-body">
              {!done && !analyzing && <div className="results-empty"><div className="results-empty-icon"><ScanLine size={27} /></div><strong>Нет результатов</strong><span>Загрузите снимки и запустите алгоритм</span></div>}
              {analyzing && <div className="results-empty"><Loader2 size={26} className="spin" /><span>Анализируем изменения...</span></div>}
              {done && (
                <>
                  <div className="result-summary">
                    <div><strong>{detections.length}</strong><span>изменения</span></div>
                    <div><strong>{project.metrics[0]?.value ?? '—'}</strong><span>целевая метрика</span></div>
                    <div><strong>{Math.round(detections.reduce((a, d) => a + d.confidence, 0) / detections.length)}%</strong><span>ср. уверенность</span></div>
                  </div>
                  <div className="detection-list">
                    {detections.map((d) => (
                      <button key={d.id} className={`detection-item ${selectedDetection === d.id ? 'active' : ''}`} onClick={() => setSelectedDetection(d.id)}>
                        <span className="detection-dot" style={{ background: d.color }} />
                        <span className="detection-info"><strong>{d.type}</strong><small>{d.code} · {d.area}</small></span>
                        <span className="detection-conf">{d.confidence}%</span>
                      </button>
                    ))}
                  </div>
                  <Link to={`/project/${project.num}/findings`} className="btn btn--ghost btn--block"><FileImage size={16} /> Создать дело по изменению</Link>
                  <button className="btn btn--ghost btn--block" disabled><Trash2 size={16} /> Отклонить ложное срабатывание</button>
                </>
              )}
            </div>
          </Card>
        </div>
      </div>
      <PageFooter />
    </div>
  )
}

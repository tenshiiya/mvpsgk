import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Camera,
  Check,
  Download,
  FileVideo2,
  Image as ImageIcon,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react'
import { Badge, Card, CardHeader, EmptyState, PageFooter, PageHeader, SourceTag } from '../components'
import { getAllMedia, removeMedia, saveMedia, updateMedia, type MediaKind, type MediaRecord } from '../mediaStorage'
import { getProject } from '../projectData'
import { useToast } from '../toast'

const MAX_FILE_SIZE = 150 * 1024 * 1024
const PHOTO_EXT = ['jpg', 'jpeg', 'png', 'webp', 'tif', 'tiff', 'heic', 'avif']
const VIDEO_EXT = ['mp4', 'mov', 'm4v', 'webm', 'avi']

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} МБ`
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} КБ`
  return `${bytes} Б`
}

function fileKind(file: File): MediaKind | null {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
  if (file.type.startsWith('image/') || PHOTO_EXT.includes(ext)) return 'photo'
  if (file.type.startsWith('video/') || VIDEO_EXT.includes(ext)) return 'video'
  return null
}

function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `media-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

type EditableFields = Pick<MediaRecord, 'flightDate' | 'altitude' | 'gsd' | 'sensor' | 'plot' | 'note'>

function MetadataEditor({ item, onSave, onCancel }: {
  item: MediaRecord
  onSave: (patch: EditableFields) => void
  onCancel: () => void
}) {
  const [form, setForm] = useState<EditableFields>({
    flightDate: item.flightDate,
    altitude: item.altitude,
    gsd: item.gsd,
    sensor: item.sensor,
    plot: item.plot,
    note: item.note,
  })
  const set = (key: keyof EditableFields, value: string) => setForm((f) => ({ ...f, [key]: value }))

  return (
    <form className="media-form" onSubmit={(e) => { e.preventDefault(); onSave(form) }}>
      <h3>Метаданные файла</h3>
      <p className="media-form-hint">{item.name}</p>
      <label><span>Дата съёмки</span><input type="date" value={form.flightDate} onChange={(e) => set('flightDate', e.target.value)} /></label>
      <label><span>Высота, м</span><input value={form.altitude} placeholder="например, 100" onChange={(e) => set('altitude', e.target.value)} /></label>
      <label><span>Разрешение (GSD)</span><input value={form.gsd} placeholder="2–4 см/пикс" onChange={(e) => set('gsd', e.target.value)} /></label>
      <label><span>БПЛА / камера</span><input value={form.sensor} onChange={(e) => set('sensor', e.target.value)} /></label>
      <label><span>Объект / участок</span><input value={form.plot} placeholder="например, Северный, 47" onChange={(e) => set('plot', e.target.value)} /></label>
      <label><span>Примечание</span><textarea rows={3} value={form.note} placeholder="Условия съёмки, номер маршрута..." onChange={(e) => set('note', e.target.value)} /></label>
      <div className="media-form-actions">
        <button type="button" className="btn btn--ghost" onClick={onCancel}>Отмена</button>
        <button type="submit" className="btn btn--primary"><Check size={15} /> Сохранить</button>
      </div>
    </form>
  )
}

export default function MediaLibrary() {
  const project = getProject()
  const toast = useToast()
  const [items, setItems] = useState<MediaRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [query, setQuery] = useState('')
  const [kindFilter, setKindFilter] = useState<'all' | MediaKind>('all')
  const [preview, setPreview] = useState<MediaRecord | null>(null)
  const [editing, setEditing] = useState<MediaRecord | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const urls = useRef(new Map<string, string>())

  useEffect(() => {
    let active = true
    getAllMedia()
      .then((data) => { if (active) setItems(data) })
      .catch(() => { if (active) setError('Не удалось прочитать локальное хранилище браузера') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    const map = urls.current
    const alive = new Set(items.map((i) => i.id))
    map.forEach((url, id) => {
      if (!alive.has(id)) {
        URL.revokeObjectURL(url)
        map.delete(id)
      }
    })
    items.forEach((item) => {
      if (!map.has(item.id)) map.set(item.id, URL.createObjectURL(item.blob))
    })
  }, [items])

  useEffect(() => () => {
    urls.current.forEach((url) => URL.revokeObjectURL(url))
    urls.current.clear()
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setPreview(null); setEditing(null) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const filtered = useMemo(() => items.filter((item) => {
    const q = query.toLowerCase()
    return (kindFilter === 'all' || item.kind === kindFilter) &&
      (!q || [item.name, item.plot, item.sensor, item.note].some((v) => v.toLowerCase().includes(q)))
  }), [items, query, kindFilter])

  const totals = useMemo(() => ({
    photos: items.filter((i) => i.kind === 'photo').length,
    videos: items.filter((i) => i.kind === 'video').length,
    size: items.reduce((sum, i) => sum + i.size, 0),
  }), [items])

  async function handleFiles(fileList: FileList | File[]) {
    const files = Array.from(fileList)
    if (!files.length) return
    const accepted: MediaRecord[] = []
    const problems: string[] = []
    for (const file of files) {
      const kind = fileKind(file)
      if (!kind) { problems.push(`${file.name}: неподдерживаемый формат`); continue }
      if (file.size > MAX_FILE_SIZE) { problems.push(`${file.name}: файл больше 150 МБ`); continue }
      accepted.push({
        id: newId(),
        name: file.name,
        kind,
        mime: file.type || (kind === 'photo' ? 'image/jpeg' : 'video/mp4'),
        size: file.size,
        blob: file,
        addedAt: new Date().toISOString(),
        flightDate: new Date(file.lastModified).toISOString().slice(0, 10),
        altitude: '',
        gsd: '2–4 см/пикс',
        sensor: 'DJI Mavic 3 Enterprise RTK',
        plot: '',
        note: '',
      })
    }
    setBusy(true)
    setError(problems.join(' · '))
    try {
      await saveMedia(accepted)
      setNotice(`Загружено файлов: ${accepted.length}`)
      toast(`Загружено файлов: ${accepted.length}`)
    } catch {
      setNotice('')
      setError(`${error ? `${error} · ` : ''}Файлы показаны, но не сохранены в браузере (нет места или доступ запрещён)`)
    }
    setItems((prev) => [...accepted, ...prev])
    setBusy(false)
  }

  async function handleDelete(item: MediaRecord) {
    try {
      await removeMedia(item.id)
      setItems((prev) => prev.filter((i) => i.id !== item.id))
      setPreview(null)
      setEditing(null)
      setNotice(`Удалён файл ${item.name}`)
      toast(`Удалён файл ${item.name}`)
    } catch {
      setError('Не удалось удалить файл из локального хранилища')
    }
  }

  async function handleSave(patch: EditableFields) {
    if (!editing) return
    try {
      await updateMedia(editing.id, patch)
      setItems((prev) => prev.map((i) => i.id === editing.id ? { ...i, ...patch } : i))
      setEditing(null)
      setPreview({ ...editing, ...patch })
      setNotice('Метаданные сохранены')
      toast('Метаданные сохранены')
    } catch {
      setError('Не удалось сохранить метаданные')
    }
  }

  const active = editing ?? preview
  const capture = project.inputs.find((i) => i.key.toLowerCase().includes('надир'))?.value ?? ''

  return (
    <div className="page">
      <PageHeader
        title="Съёмка БПЛА"
        subtitle="Загрузка и каталогизация фото- и видеоматериалов облёта по задаче TASK-01"
        actions={
          <>
            <span className="badge badge--success"><ShieldCheck size={14} /> Только локально</span>
            <button className="btn btn--primary" disabled={busy} onClick={() => inputRef.current?.click()}><UploadCloud size={17} /> Загрузить файлы</button>
          </>
        }
      />

      <input
        ref={inputRef}
        hidden
        type="file"
        multiple
        accept="image/*,video/*,.tif,.tiff,.heic,.avif"
        onChange={(e) => { void handleFiles(e.target.files ?? []); e.target.value = '' }}
      />

      <div
        className={`media-drop ${dragOver ? 'is-over' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragOver(false)
          void handleFiles(e.dataTransfer.files)
        }}
        onClick={() => inputRef.current?.click()}
      >
        <div className="media-drop-icon"><UploadCloud size={26} /></div>
        <div className="media-drop-text">
          <strong>Перетащите снимки и видео с БПЛА сюда</strong>
          <span>Фото: JPG, PNG, TIFF, HEIC, WEBP · Видео: MP4, MOV, WEBM · до 150 МБ на файл</span>
        </div>
        <button className="btn btn--primary" onClick={(e) => { e.stopPropagation(); inputRef.current?.click() }}>
          <Plus size={16} /> Выбрать файлы
        </button>
      </div>

      {error && <div className="media-alert media-alert--error"><span>{error}</span><button onClick={() => setError('')} aria-label="Закрыть"><X size={15} /></button></div>}
      {notice && <div className="media-alert media-alert--ok"><Check size={15} /><span>{notice}</span><button onClick={() => setNotice('')} aria-label="Закрыть"><X size={15} /></button></div>}

      <div className="portfolio-summary">
        <div className="summary-tile"><span className="summary-dot" style={{ background: '#0ea5a4' }} /><span className="summary-label">Фото на ортофотоплане</span><strong>{totals.photos}</strong></div>
        <div className="summary-tile"><span className="summary-dot" style={{ background: '#8b5cf6' }} /><span className="summary-label">Видео облётов</span><strong>{totals.videos}</strong></div>
        <div className="summary-tile"><span className="summary-dot" style={{ background: '#f59e0b' }} /><span className="summary-label">Общий объём</span><strong>{formatSize(totals.size)}</strong></div>
        <div className="summary-tile"><span className="summary-dot" style={{ background: '#22c55e' }} /><span className="summary-label">Всего файлов</span><strong>{items.length}</strong></div>
      </div>

      <div className="dashboard-grid-two">
        <Card className="span-7">
          <CardHeader
            title="Медиатека облёта"
            subtitle="Файлы сохраняются в браузере и доступны после перезагрузки"
            action={<SourceTag>локальные данные</SourceTag>}
          />
          <div className="media-toolbar">
            <label className="media-search"><Search size={16} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Поиск по имени, участку, сенсору..." /></label>
            <div className="filter-chips">
              {([['all', 'Все'], ['photo', 'Фото'], ['video', 'Видео']] as const).map(([key, label]) => (
                <button key={key} className={`chip ${kindFilter === key ? 'active' : ''}`} onClick={() => setKindFilter(key)}>{label}</button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="media-loading">Загружаем локальное хранилище…</div>
          ) : filtered.length === 0 ? (
            <EmptyState icon={<Camera size={26} />} title="Файлов пока нет" text="Загрузите фото и видео БПЛА — они появятся здесь с метаданными" />
          ) : (
            <div className="media-grid">
              {filtered.map((item) => {
                const url = urls.current.get(item.id) ?? ''
                return (
                  <div className="media-card" key={item.id}>
                    <button className="media-thumb" onClick={() => setPreview(item)} aria-label={`Открыть ${item.name}`}>
                      {item.kind === 'photo'
                        ? <img src={url} alt={item.name} />
                        : <video src={`${url}#t=0.1`} preload="metadata" muted playsInline />}
                      <span className="media-kind">{item.kind === 'photo' ? <ImageIcon size={12} /> : <FileVideo2 size={12} />}{item.kind === 'photo' ? 'Фото' : 'Видео'}</span>
                    </button>
                    <div className="media-card-body">
                      <strong title={item.name}>{item.name}</strong>
                      <div className="media-card-meta"><span>{formatSize(item.size)}</span><span>{item.flightDate || 'дата не указана'}</span></div>
                      <div className="media-card-tags">
                        {item.plot && <span className="mini-tag">{item.plot}</span>}
                        {item.altitude && <span className="mini-tag">{item.altitude} м</span>}
                      </div>
                      <div className="media-card-actions">
                        <button className="icon-btn" title="Метаданные" onClick={() => setEditing(item)}><Pencil size={15} /></button>
                        <a className="icon-btn" title="Скачать" href={url} download={item.name}><Download size={15} /></a>
                        <button className="icon-btn" title="Удалить" onClick={() => void handleDelete(item)}><Trash2 size={15} /></button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </Card>

        <div className="media-side">
          <Card>
            <CardHeader title="Параметры съёмки" subtitle="Рекомендации из задачи 1" action={<SourceTag />} />
            <div className="media-info-list">
              <div><span>БПЛА</span><strong>DJI Mavic 3 Enterprise RTK</strong></div>
              <div><span>Сенсор</span><strong>RGB, штатная камера</strong></div>
              <div><span>Высота</span><strong>80–120 м</strong></div>
              <div><span>Разрешение</span><strong>2–4 см/пикс</strong></div>
              <div><span>Перекрытие</span><strong>75–80 % / 65–70 %</strong></div>
            </div>
            {capture && <div className="media-capture-note">{capture}</div>}
          </Card>
          <Card>
            <CardHeader title="Как это работает" subtitle="Только frontend, без сервера" />
            <div className="media-steps">
              <div><span>01</span><p>Файлы добавляются через кнопку или перетаскивание.</p></div>
              <div><span>02</span><p>Снимки и видео сохраняются в IndexedDB браузера.</p></div>
              <div><span>03</span><p>Метаданные можно уточнить — дата, высота, GSD, участок.</p></div>
              <div><span>04</span><p>Файлы доступны после перезагрузки страницы на этом устройстве.</p></div>
            </div>
          </Card>
          <Card>
            <CardHeader title="Безопасность данных" subtitle="Только локальная обработка" />
            <p className="media-note">Файлы остаются в браузере на этом устройстве и не отправляются на сервер. Лица и госномера автомобилей не являются целью анализа.</p>
            <div className="source-line"><SourceTag /> frontend-прототип</div>
          </Card>
        </div>
      </div>

      {active && (
        <div className="media-modal" onClick={() => { setPreview(null); setEditing(null) }}>
          <div className="media-modal-inner" onClick={(e) => e.stopPropagation()}>
            <button className="media-modal-close" onClick={() => { setPreview(null); setEditing(null) }} aria-label="Закрыть"><X size={20} /></button>
            {editing ? (
              <MetadataEditor item={editing} onSave={(patch) => void handleSave(patch)} onCancel={() => setEditing(null)} />
            ) : preview && (
              <div className="media-modal-grid">
                <div className="media-modal-preview">
                  {preview.kind === 'photo'
                    ? <img src={urls.current.get(preview.id) ?? ''} alt={preview.name} />
                    : <video src={urls.current.get(preview.id) ?? ''} controls playsInline />}
                </div>
                <div className="media-modal-side">
                  <Badge tone={preview.kind === 'photo' ? 'info' : 'warning'}>{preview.kind === 'photo' ? 'Фото БПЛА' : 'Видео БПЛА'}</Badge>
                  <h2>{preview.name}</h2>
                  <div className="media-modal-list">
                    <div><span>Объём</span><strong>{formatSize(preview.size)}</strong></div>
                    <div><span>Дата съёмки</span><strong>{preview.flightDate || '—'}</strong></div>
                    <div><span>Высота</span><strong>{preview.altitude ? `${preview.altitude} м` : '—'}</strong></div>
                    <div><span>GSD</span><strong>{preview.gsd || '—'}</strong></div>
                    <div><span>БПЛА / камера</span><strong>{preview.sensor || '—'}</strong></div>
                    <div><span>Участок</span><strong>{preview.plot || '—'}</strong></div>
                    {preview.note && <div><span>Примечание</span><strong>{preview.note}</strong></div>}
                    <div><span>Формат</span><strong>{preview.mime}</strong></div>
                  </div>
                  <div className="media-modal-actions">
                    <button className="btn btn--ghost" onClick={() => setEditing(preview)}><Pencil size={15} /> Метаданные</button>
                    <a className="btn btn--ghost" href={urls.current.get(preview.id) ?? ''} download={preview.name}><Download size={15} /> Скачать</a>
                    <button className="btn btn--primary" onClick={() => void handleDelete(preview)}><Trash2 size={15} /> Удалить</button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <PageFooter />
    </div>
  )
}

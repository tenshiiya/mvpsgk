import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, CheckCircle2, CircleStop, CloudOff, Cpu, FileImage, Play, Plus, Timer } from 'lucide-react'
import { Badge, Card, CardHeader, EmptyState, PageFooter, PageHeader, Progress, SourceTag } from '../components'
import { checkAiServer, confidenceToSensitivity, DEFAULT_PLOT, runDetection, type AiDetection, type AiServerInfo } from '../aiApi'
import { addFindings, findings, type Finding } from '../findings'
import { getAllMedia, type MediaRecord } from '../mediaStorage'
import { useToast } from '../toast'

type JobStatus = 'queued' | 'processing' | 'completed' | 'stopped'

interface Job {
  id: string
  name: string
  kind: string
  status: JobStatus
  progress: number
  frames: number
  detections: number
  zone: string
  operator: string
  createdAt: string
  mediaId: string
  confidence: number
  model?: string
  annotatedImage?: string
  error?: string
}

interface LogEntry { id: string; time: string; status: JobStatus; message: string; source: string }
interface LatestResult {
  name: string
  image: string | null
  detections: AiDetection[]
  findingIds: string[]
  model: string
}

const JOBS_KEY = 'aerokontrol:jobs'
const LOGS_KEY = 'aerokontrol:logs'

const statusMeta: Record<JobStatus, { label: string; tone: 'info' | 'warning' | 'success' | 'neutral' }> = {
  queued: { label: 'В очереди', tone: 'warning' },
  processing: { label: 'В работе', tone: 'info' },
  completed: { label: 'Завершён', tone: 'success' },
  stopped: { label: 'Остановлен', tone: 'neutral' },
}

function readStored<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key)
    const items = raw ? JSON.parse(raw) as T[] : []
    // Незавершённые задачи после перезагрузки не могут быть продолжены
    return key === JOBS_KEY
      ? items.map((item) => (item as Job).status === 'processing' ? { ...item, status: 'stopped' as JobStatus } : item)
      : items
  } catch {
    return []
  }
}

function nowTime() {
  return new Date().toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

function formatCapture(raw: string | null | undefined): { date: string; time: string } {
  const match = raw ? raw.match(/^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2})/) : null
  if (!match) {
    const now = new Date()
    return {
      date: now.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' }),
      time: now.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
    }
  }
  return { date: `${match[3]}.${match[2]}.${match[1]}`, time: `${match[4]}:${match[5]}` }
}

function detectionTitle(type: string) {
  return type === 'building' ? 'Здание / постройка' : type
}

export default function Analysis() {
  const toast = useToast()
  const [media, setMedia] = useState<MediaRecord[]>([])
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [zone, setZone] = useState('Северный, 47')
  const [operator, setOperator] = useState('Алексей Ковалёв')
  const [confidence, setConfidence] = useState(0.25)
  const [jobs, setJobs] = useState<Job[]>(() => readStored<Job>(JOBS_KEY))
  const [logs, setLogs] = useState<LogEntry[]>(() => readStored<LogEntry>(LOGS_KEY))
  const [server, setServer] = useState<AiServerInfo>({ ok: false })
  const [latest, setLatest] = useState<LatestResult | null>(null)
  const startedJobs = useRef(new Set<string>())
  const controllers = useRef(new Map<string, AbortController>())

  useEffect(() => { getAllMedia().then(setMedia).catch(() => setMedia([])) }, [])
  useEffect(() => { checkAiServer().then(setServer) }, [])
  useEffect(() => { localStorage.setItem(JOBS_KEY, JSON.stringify(jobs)) }, [jobs])
  useEffect(() => { localStorage.setItem(LOGS_KEY, JSON.stringify(logs)) }, [logs])

  function addLog(status: JobStatus, message: string, source: string) {
    setLogs((prev) => [{
      id: `log-${Date.now()}-${Math.random()}`,
      time: nowTime(),
      status,
      message,
      source,
    }, ...prev].slice(0, 60))
  }

  /* Реальный инференс: по каждой задаче вызывается модель, а не таймер-заглушка */
  useEffect(() => {
    jobs.filter((job) => job.status === 'processing' && !startedJobs.current.has(job.id)).forEach((job) => {
      startedJobs.current.add(job.id)
      const controller = new AbortController()
      controllers.current.set(job.id, controller)

      void (async () => {
        const item = media.find((record) => record.id === job.mediaId)
        if (!item) {
          setJobs((prev) => prev.map((j) => j.id === job.id ? { ...j, status: 'stopped', error: 'Файл не найден в медиатеке' } : j))
          return
        }
        if (item.kind !== 'photo') {
          setJobs((prev) => prev.map((j) => j.id === job.id ? { ...j, status: 'stopped', error: 'Модель обрабатывает только фото' } : j))
          addLog('stopped', `Пропущено видео — нужен кадр: ${item.name}`, job.name)
          return
        }

        try {
          setJobs((prev) => prev.map((j) => j.id === job.id ? { ...j, progress: 20 } : j))
          const result = await runDetection(
            item.blob,
            item.name,
            confidenceToSensitivity(job.confidence),
            DEFAULT_PLOT,
            controller.signal,
          )

          const captured = formatCapture(result.captured_at)
          const created: Finding[] = result.detections.map((detection, index) => ({
            id: `AI-${Date.now().toString().slice(-6)}-${index + 1}`,
            projectNum: '1',
            code: detection.type === 'building' ? 'building' : 'other',
            className: detectionTitle(detection.type),
            title: `Обнаружен объект «${detectionTitle(detection.type)}» по результатам ИИ-анализа`,
            plot: job.zone,
            cadastral: '—',
            district: 'Ставропольский р-н',
            date: captured.date,
            time: captured.time,
            area: detection.area_m2,
            confidence: Math.round(detection.confidence * 100),
            sensor: `YOLOv8s-seg · ${result.model}`,
            altitude: 0,
            coords: `${detection.centroid.lat.toFixed(4)}° N, ${detection.centroid.lng.toFixed(4)}° E`,
            description: detection.recommendation,
            status: 'new',
            inspector: null,
            priority: detection.severity === 'high' ? 'Высокая' : detection.severity === 'medium' ? 'Средняя' : 'Низкая',
            extra: `model=${result.model}; detection=${detection.id}; image=${item.name}`,
          }))

          addFindings(created)
          setLatest({
            name: item.name,
            image: result.annotated_image,
            detections: result.detections,
            findingIds: created.map((finding) => finding.id),
            model: result.model,
          })
          setJobs((prev) => prev.map((j) => j.id === job.id ? {
            ...j,
            status: 'completed',
            progress: 100,
            frames: 1,
            detections: result.summary.count,
            model: result.model,
            annotatedImage: result.annotated_image || undefined,
          } : j))
          addLog('completed', `ИИ-анализ завершён: ${item.name} · найдено ${result.summary.count} · модель ${result.model}`, job.name)
          toast(`Готово: найдено ${result.summary.count} объектов`, 'success')
        } catch (error) {
          if (controller.signal.aborted) return
          const message = error instanceof Error ? error.message : 'Ошибка инференса'
          setJobs((prev) => prev.map((j) => j.id === job.id ? { ...j, status: 'stopped', error: message } : j))
          addLog('stopped', `Ошибка анализа: ${message}`, job.name)
          toast(message, 'error')
        } finally {
          controllers.current.delete(job.id)
        }
      })()
    })
  }, [jobs, media])

  const demoDetections = useMemo(() => findings.slice(0, 4), [])

  function startAnalysis() {
    if (!selectedIds.length) {
      toast('Сначала выберите фото из медиатеки', 'error')
      return
    }
    if (!server.ok) {
      toast('Сервер нейросети не запущен. Запустите start_ai.bat', 'error')
      return
    }
    const selected = media.filter((item) => selectedIds.includes(item.id))
    const photo = selected.find((item) => item.kind === 'photo')
    if (!photo) {
      toast('Модель работает с фотографиями — выберите фото', 'error')
      return
    }

    selected.filter((item) => item.kind === 'photo').forEach((item, index) => {
      const job: Job = {
        id: `job-${Date.now()}-${index}`,
        name: item.name,
        kind: 'Фото · YOLOv8',
        status: 'processing',
        progress: 0,
        frames: 0,
        detections: 0,
        zone,
        operator,
        createdAt: nowTime(),
        mediaId: item.id,
        confidence,
      }
      setJobs((prev) => [job, ...prev])
      addLog('processing', `Отправлено в модель: ${item.name} · порог ${confidence.toFixed(2)}`, job.name)
    })

    toast(`Запущен ИИ-анализ фото: ${selected.filter((item) => item.kind === 'photo').length}`)
    setSelectedIds([])
  }

  function stopJob(job: Job) {
    controllers.current.get(job.id)?.abort()
    setJobs((prev) => prev.map((item) => item.id === job.id ? { ...item, status: 'stopped' } : item))
    addLog('stopped', `Обработка остановлена оператором: ${job.name}`, job.name)
    toast('Запрошена остановка анализа', 'info')
  }

  return (
    <div className="page">
      <PageHeader
        title="Анализ БПЛА"
        subtitle={server.ok
          ? `Реальный инференс YOLOv8s-seg · модель ${server.model || 'загружена'}`
          : 'Сервер нейросети не запущен — запустите start_ai.bat'}
        actions={server.ok
          ? <SourceTag><Cpu size={12} /> YOLOv8 · backend</SourceTag>
          : <SourceTag><CloudOff size={12} /> модель офлайн</SourceTag>}
      />

      <div className="analysis-layout">
        <div className="analysis-stack">
          <Card>
            <CardHeader title="Новый анализ" subtitle="Фото берутся из раздела «Съёмка БПЛА» и обрабатываются моделью" action={<Link to="/media" className="btn btn--ghost btn--small"><Plus size={14} /> Загрузить медиа</Link>} />
            <div className="analysis-form">
              {media.length === 0 ? (
                <EmptyState icon={<FileImage size={26} />} title="Медиатека пуста" text="Загрузите фото БПЛА, чтобы запустить анализ" />
              ) : (
                <div className="analysis-files">
                  {media.map((item) => (
                    <label className={`analysis-file ${selectedIds.includes(item.id) ? 'selected' : ''}`} key={item.id}>
                      <input
                        type="checkbox"
                        disabled={item.kind !== 'photo'}
                        checked={selectedIds.includes(item.id)}
                        onChange={() => setSelectedIds((prev) => prev.includes(item.id)
                          ? prev.filter((id) => id !== item.id)
                          : [...prev, item.id])}
                      />
                      <span className="analysis-file-icon">{item.kind === 'photo' ? <FileImage size={16} /> : <Activity size={16} />}</span>
                      <span className="analysis-file-name">{item.name}</span>
                      <small>{item.kind === 'photo' ? 'Фото' : 'Видео · не поддерживается моделью'}</small>
                    </label>
                  ))}
                </div>
              )}
              <div className="analysis-fields">
                <label><span>Участок / объект</span><input value={zone} onChange={(e) => setZone(e.target.value)} /></label>
                <label><span>Оператор</span><input value={operator} onChange={(e) => setOperator(e.target.value)} /></label>
                <label><span>Порог уверенности: {confidence.toFixed(2)}</span><input type="range" min="0.05" max="0.9" step="0.05" value={confidence} onChange={(e) => setConfidence(Number(e.target.value))} /></label>
              </div>
              <button className="btn btn--primary btn--block" onClick={startAnalysis}><Play size={16} /> Запустить ИИ-анализ выбранных фото</button>
            </div>
          </Card>

          <Card>
            <CardHeader title="Очередь обработки" subtitle={`${jobs.length} задач в журнале`} action={<Badge tone="info"><Timer size={12} /> реальный инференс</Badge>} />
            <div className="job-list">
              {jobs.length === 0 && <div className="empty-inline">Задач пока нет. Выберите фото и запустите анализ.</div>}
              {jobs.map((job) => (
                <div className="job-item" key={job.id}>
                  <div className="job-main">
                    <strong title={job.name}>{job.name}</strong>
                    <small>
                      {job.kind} · {job.zone} · {job.createdAt} · {job.detections} детекций
                      {job.model ? ` · ${job.model}` : ''}
                      {job.error ? ` · ${job.error}` : ''}
                    </small>
                    <Progress value={job.progress} thin color={job.status === 'completed' ? '#22c55e' : '#0ea5a4'} />
                  </div>
                  <div className="job-side">
                    <Badge tone={statusMeta[job.status].tone}>{statusMeta[job.status].label}</Badge>
                    <span className="job-progress">{job.progress}%</span>
                    {(job.status === 'processing' || job.status === 'queued') && <button className="btn btn--ghost btn--small" onClick={() => stopJob(job)}><CircleStop size={14} /> Стоп</button>}
                    {job.status === 'completed' && <span className="job-done"><CheckCircle2 size={14} /> готово</span>}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <div className="analysis-side">
          <Card>
            <CardHeader
              title="Разметка модели"
              subtitle={latest ? `${latest.name} · ${latest.model}` : 'После анализа появится размеченный снимок'}
            />
            {latest?.image ? (
              <div className="ai-preview">
                <img src={latest.image} alt="Снимок с разметкой нейросети" />
                <small>Маски, рамки, класс и уверенность нанесены моделью</small>
              </div>
            ) : (
              <div className="empty-inline">Запустите анализ фото — здесь появится размеченный снимок.</div>
            )}
          </Card>

          <Card>
            <CardHeader title="Последние детекции" subtitle={latest ? `Результат модели · ${latest.detections.length}` : 'Пример карточек результатов'} />
            <div className="detection-feed">
              {latest ? latest.detections.slice(0, 6).map((detection, index) => (
                <Link className="detection-feed-item" to={`/project/1/findings/${latest.findingIds[index]}`} key={detection.id}>
                  <div className="detection-feed-thumb">
                    {latest.image ? <img src={latest.image} alt="разметка" /> : <FileImage size={16} />}
                  </div>
                  <div>
                    <strong>{detectionTitle(detection.type)}</strong>
                    <small>
                      {detection.centroid.lat.toFixed(4)}, {detection.centroid.lng.toFixed(4)} · {detection.area_m2} м² · {(detection.confidence * 100).toFixed(0)}%
                    </small>
                  </div>
                  <Badge tone={detection.severity === 'high' ? 'danger' : detection.severity === 'medium' ? 'warning' : 'info'}>
                    {detection.severity === 'high' ? 'высокая' : detection.severity === 'medium' ? 'средняя' : 'низкая'}
                  </Badge>
                </Link>
              )) : demoDetections.map((finding, index) => (
                <div className="detection-feed-item" key={finding.id}>
                  <div className="detection-feed-thumb"><Activity size={16} /></div>
                  <div>
                    <strong>{finding.className}</strong>
                    <small>{finding.plot} · пример {index + 1} · {finding.confidence}%</small>
                  </div>
                  <Badge tone={finding.confidence >= 90 ? 'danger' : finding.confidence >= 80 ? 'warning' : 'info'}>демо</Badge>
                </div>
              ))}
            </div>
            <Link to="/project/1/findings" className="btn btn--ghost btn--block">Открыть реестр находок</Link>
          </Card>

          <Card>
            <CardHeader title="Журнал событий" subtitle="Последние действия системы" action={<span className="count-pill">{logs.length}</span>} />
            <div className="analysis-log">
              {logs.length === 0 && <div className="empty-inline">Событий пока нет.</div>}
              {logs.map((log) => (
                <div className="log-row" key={log.id}>
                  <span className="mono">{log.time}</span>
                  <Badge tone={statusMeta[log.status].tone}>{statusMeta[log.status].label}</Badge>
                  <span>{log.message}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
      <PageFooter />
    </div>
  )
}

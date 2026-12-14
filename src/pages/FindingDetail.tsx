import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, CalendarDays, Check, ChevronRight, Copy, Download, FileText, Gauge, MapPin, Navigation, Printer, Ruler, Send, ShieldCheck, Target } from 'lucide-react'
import { Card, CardHeader, DroneIcon, PageFooter, Progress, SourceTag, StatusBadge } from '../components'
import { effectiveStatus, getFindings, saveReviewStatus, statusMeta, type Finding, type FindingStatus } from '../findings'
import { getProject } from '../projectData'
import { ProjectScene } from '../scenes'
import { useToast } from '../toast'

type ViewMode = 'before' | 'after' | 'split'

export default function FindingDetail() {
  const { projectId, findingId } = useParams()
  const navigate = useNavigate()
  const project = getProject(projectId)
  const finding = getFindings(project.num).find((f) => f.id === findingId) ?? getFindings(project.num)[0]
  const related = getFindings(project.num).filter((f) => f.id !== finding.id).slice(0, 3)
  const toast = useToast()
  const [reviewStatus, setReviewStatus] = useState<FindingStatus>(() => effectiveStatus(finding))
  const [view, setView] = useState<ViewMode>('split')
  const [comment, setComment] = useState('')
  const [sent, setSent] = useState(false)

  useEffect(() => setReviewStatus(effectiveStatus(finding)), [finding.id])

  function changeStatus(status: FindingStatus) {
    setReviewStatus(status)
    saveReviewStatus(finding.id, status)
    toast(`Статус проверки: ${statusMeta[status].label}`)
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify({ ...finding, reviewStatus }, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${finding.id}.json`
    link.click()
    URL.revokeObjectURL(url)
    toast('Карточка находки экспортирована в JSON')
  }

  const history = [
    { title: 'Обнаружено изменение', date: `${finding.date}, ${finding.time}`, text: `Модель отнесла объект к классу ${finding.code} с уверенностью ${finding.confidence}%. Снимок получен с БПЛА DJI Mavic 3 Enterprise RTK.`, kind: 'detect' },
    { title: 'Создана карточка находки', date: `${finding.date}, ${Math.max(Number(finding.time.split(':')[0]) + 1, 12)}:05`, text: `Объект зарегистрирован в реестре проекта ${project.code} и направлен на проверку.`, kind: 'info' },
    { title: 'Геоанализ выполнен', date: `${finding.date}, 15:20`, text: 'Контур сопоставлен с границами объекта, площадь пересчитана по ортофотоплану. Результат сохранён в слое GeoJSON.', kind: 'info' },
    { title: 'Запрошена проверка', date: '29.11.2026, 09:10', text: 'Карточка передана ответственному специалисту для принятия решения. Требуется подтверждение по шаблону заказчика.', kind: 'action' },
  ]

  return (
    <div className="page" style={{ ['--accent' as string]: project.accent, ['--accent-soft' as string]: project.soft }}>
      <button className="back-link" onClick={() => navigate(`/project/${project.num}/findings`)}><ArrowLeft size={16} /> К реестру находок</button>

      <div className="detail-header">
        <div>
          <div className="detail-kicker"><span className="case-id">{finding.id}</span><StatusBadge status={reviewStatus} /><span className="mini-tag" style={{ background: project.soft, color: project.accent }}>{finding.code}</span><SourceTag /></div>
          <h1>{finding.title}</h1>
          <p>{finding.plot} · {finding.district} · {project.code}</p>
        </div>
        <div className="detail-actions">
          <button className="btn btn--ghost" onClick={() => window.print()}><Printer size={16} /> Печать / PDF</button>
          <button className="btn btn--ghost" onClick={exportJson}><Download size={16} /> Экспорт JSON</button>
          <button className="btn btn--primary"><Check size={16} /> Взять в работу</button>
        </div>
      </div>

      <div className="detail-grid">
        <div className="detail-main">
          <Card className="detail-photo-card">
            <CardHeader title="Снимки и слои БПЛА" subtitle={`${finding.sensor} · высота ${finding.altitude} м`}
              action={
                <div className="segmented">
                  {([['before', 'До'], ['after', 'После'], ['split', 'Совместить']] as const).map(([k, l]) => <button key={k} className={view === k ? 'active' : ''} onClick={() => setView(k)}>{l}</button>)}
                </div>
              } />
            <div className={`detail-photo ${view}`}>
              {view === 'split' ? (
                <>
                  <div className="detail-photo-half"><ProjectScene variant="before" /><span className="photo-tag">ДО · 14.10.2026</span></div>
                  <div className="detail-photo-half"><ProjectScene variant="after" /><span className="photo-tag photo-tag--red">ПОСЛЕ · 28.11.2026</span></div>
                </>
              ) : (
                <div className="detail-photo-full"><ProjectScene variant={view} /><span className="photo-tag">{view === 'before' ? 'ДО · 14.10.2026' : 'ПОСЛЕ · 28.11.2026'}</span></div>
              )}
            </div>
            <div className="photo-footer">
              <span><DroneIcon size={15} /> {finding.sensor}</span>
              <span><Ruler size={15} /> Высота {finding.altitude} м</span>
              <span><ShieldCheck size={15} /> Слой проверен оператором</span>
            </div>
          </Card>

          <Card className="timeline-card">
            <CardHeader title="История находки" subtitle="События и действия по объекту" />
            <div className="timeline">
              {history.map((h, i) => (
                <div className="timeline-item" key={i}>
                  <div className={`timeline-icon timeline-icon--${h.kind}`}>{h.kind === 'detect' ? <Target size={14} /> : h.kind === 'action' ? <Send size={14} /> : <FileText size={14} />}</div>
                  <div className="timeline-content"><div className="timeline-head"><strong>{h.title}</strong><span>{h.date}</span></div><p>{h.text}</p></div>
                </div>
              ))}
            </div>
            <div className="comment-box">
              <div className="avatar avatar--sm">АК</div>
              <div className="comment-input">
                <textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Добавить комментарий к находке..." rows={2} />
                <button className="btn btn--primary btn--small" disabled={!comment.trim()} onClick={() => { setSent(true); setComment('') }}>{sent ? <Check size={15} /> : <Send size={15} />} {sent ? 'Отправлено' : 'Отправить'}</button>
              </div>
            </div>
          </Card>
        </div>

        <div className="detail-side">
          <Card className="info-card">
            <CardHeader title="Параметры объекта" />
            <div className="info-list">
              <div><span><Target size={15} /> Класс модели</span><strong>{finding.code}</strong></div>
              <div><span><ShieldCheck size={15} /> Название класса</span><strong>{finding.className}</strong></div>
              <div className="review-row">
                <span><ShieldCheck size={15} /> Статус проверки</span>
                <select value={reviewStatus} onChange={(e) => changeStatus(e.target.value as FindingStatus)}>
                  {(Object.keys(statusMeta) as FindingStatus[]).map((key) => <option key={key} value={key}>{statusMeta[key].label}</option>)}
                </select>
              </div>
              <div><span><CalendarDays size={15} /> Обнаружено</span><strong>{finding.date}, {finding.time}</strong></div>
              <div><span><Ruler size={15} /> Площадь</span><strong>{finding.area} м²</strong></div>
              {finding.extra && <div><span><Gauge size={15} /> Доп. признак</span><strong>{finding.extra}</strong></div>}
              <div><span><MapPin size={15} /> Объект / участок</span><strong>{finding.plot}</strong></div>
              <div><span><Navigation size={15} /> Координаты</span><strong>{finding.coords}</strong></div>
              <div><span><FileText size={15} /> Ответственный</span><strong>{finding.inspector ?? 'Не назначен'}</strong></div>
            </div>
            <div className="confidence-block">
              <div className="confidence-head"><span><Gauge size={15} /> Уверенность модели</span><strong>{finding.confidence}%</strong></div>
              <Progress value={finding.confidence} color={finding.confidence >= 85 ? '#22c55e' : '#f59e0b'} />
              <p>Целевая метрика проекта: {project.metrics[0]?.raw ?? '—'}</p>
            </div>
            <div className="coord-actions">
              <button className="btn btn--ghost btn--small"><Copy size={14} /> Копировать координаты</button>
              <Link to={`/project/${project.num}/map`} className="btn btn--ghost btn--small"><MapPin size={14} /> Показать на карте</Link>
            </div>
          </Card>

          <Card className="description-card"><CardHeader title="Описание" /><p>{finding.description}</p></Card>

          <Card className="docs-card">
            <CardHeader title="Материалы" subtitle="Формируются сценарием первой версии" />
            <div className="doc-list">
              {project.artifacts.split(';').slice(0, 4).map((a, i) => (
                <div className="doc-item" key={i}><div className="doc-icon"><FileText size={17} /></div><div><strong>{a.trim() || `материал ${i + 1}`}</strong><span>артефакт проекта</span></div><Download size={15} /></div>
              ))}
            </div>
          </Card>

          {related.length > 0 && (
            <Card className="related-card">
              <CardHeader title="Другие находки проекта" />
              {related.map((f: Finding) => <Link key={f.id} to={`/project/${project.num}/findings/${f.id}`} className="related-item"><span className="case-id">{f.id}</span><span>{f.className}</span><ChevronRight size={15} /></Link>)}
            </Card>
          )}
        </div>
      </div>
      <PageFooter />
    </div>
  )
}

import { Link } from 'react-router-dom'
import { ArrowRight, Building2, CheckCircle2, ClipboardList, Layers3 } from 'lucide-react'
import { BulletList, Card, CardHeader, PageFooter, PageHeader, QuickLink, SourceTag } from '../components'
import { findings } from '../findings'
import { projects } from '../projectData'
import { ProjectScene } from '../scenes'

export default function Portfolio() {
  const project = projects[0]
  const asIso = (value: string) => value.replace(/^(\d{2})\.(\d{2})\.(\d{4})$/, '$3-$2-$1')
  const recent = [...findings].sort((a, b) => asIso(b.date).localeCompare(asIso(a.date))).slice(0, 5)

  return (
    <div className="page">
      <PageHeader
        title="Детекция самовольных построек"
        subtitle="Муниципальный земельный контроль: поиск строений на ортофотоплане и сравнение их с кадастровым слоем"
        actions={<Link to={`/project/${project.num}`} className="btn btn--primary"><Layers3 size={17} /> Открыть задачу</Link>}
      />

      <div className="portfolio-summary">
        <div className="summary-tile"><span className="summary-dot" style={{ background: '#0ea5a4' }} /><span className="summary-label">Задач в работе</span><strong>{projects.length}</strong></div>
        <div className="summary-tile"><span className="summary-dot" style={{ background: '#8b5cf6' }} /><span className="summary-label">Классов разметки</span><strong>{project.classes.length}</strong></div>
        <div className="summary-tile"><span className="summary-dot" style={{ background: '#22c55e' }} /><span className="summary-label">Находок в реестре</span><strong>{findings.length}</strong></div>
        <div className="summary-tile"><span className="summary-dot" style={{ background: '#f59e0b' }} /><span className="summary-label">Целевых метрик</span><strong>{project.metrics.length}</strong></div>
      </div>

      <div className="project-grid">
        <Card className="project-card" style={{ ['--accent' as string]: project.accent, ['--accent-soft' as string]: project.soft }}>
          <div className="project-card-top">
            <span className="project-code">{project.code}</span>
            <span className="project-complexity">Сложность {project.complexity}/3 · {project.team} чел. · {project.weeks} нед.</span>
          </div>
          <div className="project-visual"><ProjectScene variant="after" highlight={false} /></div>
          <div className="project-card-body">
            <div className="project-card-icon"><Building2 size={19} /></div>
            <h3>{project.short}</h3>
            <p className="project-card-title">{project.title}</p>
            <p className="project-card-customer">{project.customer.split(/\r?\n/)[0]}</p>
            <div className="project-metric-row">
              {project.metrics.slice(0, 3).map((m) => <span key={m.raw} className="metric-pill">{m.label} {m.op} {m.value}</span>)}
            </div>
            <div className="project-card-foot">
              <span><ClipboardList size={13} /> {findings.length} находок</span>
              <Link to={`/project/${project.num}`} className="project-open">Открыть <ArrowRight size={14} /></Link>
            </div>
          </div>
        </Card>
      </div>

      <div className="dashboard-grid-two">
        <Card className="span-7">
          <CardHeader title="Сценарий первой версии" subtitle="Минимальный сквозной сценарий по задаче 1" action={<QuickLink to={`/project/${project.num}`} label="Подробнее" />} />
          <div className="mini-stage-list">
            {project.scenario.map((step, i) => (
              <div className="mini-stage" key={i}>
                <span className="stage-check">{String(i + 1).padStart(2, '0')}</span>
                <div><strong>{step}</strong></div>
              </div>
            ))}
          </div>
        </Card>
        <Card className="span-5">
          <CardHeader title="Приоритеты первой версии" subtitle="Функции с высокой важностью" />
          <div className="priority-list">
            {project.priorities.filter((pr) => pr.level.toLowerCase().includes('высок')).map((pr, i) => (
              <div className="priority-row" key={i}>
                <span className="priority-num" style={{ background: project.soft, color: project.accent }}>{pr.num}</span>
                <div><strong>{pr.title}</strong><span>{project.short}</span></div>
                <CheckCircle2 size={15} className="priority-check" />
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="dashboard-grid-two">
        <Card className="span-7">
          <CardHeader title="Последние находки" subtitle="Примеры объектов из демонстрационного реестра" action={<QuickLink to="/project/1/findings" label="Реестр" />} />
          <div className="recent-list">
            {recent.map((f) => (
              <Link to={`/project/${project.num}/findings/${f.id}`} className="recent-item" key={f.id}>
                <div className="recent-thumb"><ProjectScene variant="after" highlight={false} /></div>
                <div className="recent-info">
                  <div className="recent-title">{f.title}</div>
                  <div className="recent-meta">{project.code} · {f.plot} · {f.date}</div>
                  <div className="recent-badges"><span className="mini-tag" style={{ background: project.soft, color: project.accent }}>{f.className}</span><span className="confidence-mini">{f.confidence}%</span></div>
                </div>
                <ArrowRight size={16} className="recent-arrow" />
              </Link>
            ))}
          </div>
        </Card>
        <Card className="span-5">
          <CardHeader title="Источники данных" subtitle="Собственная съёмка и открытые наборы" />
          <BulletList items={project.sources.slice(0, 5)} />
          <div className="source-line"><SourceTag /> Источник: лист «Задачи» Excel-файла</div>
        </Card>
      </div>
      <PageFooter />
    </div>
  )
}

import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowRight, ClipboardList, Database, ExternalLink, Layers3, ScanEye, Target } from 'lucide-react'
import { BulletList, Card, CardHeader, ExpandableText, PageFooter, PageHeader, QuickLink, SourceTag, StatusBadge } from '../components'
import { getFindings } from '../findings'
import { getProject } from '../projectData'
import { ProjectScene } from '../scenes'

type Tab = 'overview' | 'classes' | 'scenario' | 'stack' | 'questions'
const tabs: { key: Tab; label: string }[] = [
  { key: 'overview', label: 'Обзор' },
  { key: 'classes', label: 'Классы и метрики' },
  { key: 'scenario', label: 'Сценарий' },
  { key: 'stack', label: 'Стек и данные' },
  { key: 'questions', label: 'Вопросы куратору' },
]

export default function ProjectDashboard() {
  const { id } = useParams()
  const project = getProject(id)
  const [tab, setTab] = useState<Tab>('overview')
  const projectFindings = getFindings(project.num)

  return (
    <div className="page" style={{ ['--accent' as string]: project.accent, ['--accent-soft' as string]: project.soft }}>
      <PageHeader
        title={project.title}
        subtitle={`${project.code} · заказчик: ${project.customer.split(/\r?\n/)[0]}`}
        actions={
          <>
            <Link to={`/project/${project.num}/compare`} className="btn btn--ghost"><ScanEye size={16} /> Сравнить снимки</Link>
            <Link to={`/project/${project.num}/map`} className="btn btn--primary"><Layers3 size={17} /> Открыть карту</Link>
          </>
        }
      />

      <Card className="project-hero">
        <div className="project-hero-visual"><ProjectScene variant="after" highlight={false} /></div>
        <div className="project-hero-body">
          <div className="hero-badges"><span className="project-code">{project.code}</span><SourceTag /></div>
          <h2>{project.short}</h2>
          <p className="hero-lead">{project.goal}</p>
          <div className="hero-stats">
            <div><strong>{project.complexity}/3</strong><span>сложность</span></div>
            <div><strong>{project.team}</strong><span>человек в команде</span></div>
            <div><strong>{project.weeks} нед.</strong><span>срок</span></div>
            <div><strong>{project.classes.length}</strong><span>классов разметки</span></div>
            <div><strong>{projectFindings.length}</strong><span>находок в реестре</span></div>
          </div>
        </div>
      </Card>

      <div className="tabs">
        {tabs.map((t) => <button key={t.key} className={tab === t.key ? 'active' : ''} onClick={() => setTab(t.key)}>{t.label}</button>)}
      </div>

      {tab === 'overview' && (
        <div className="dashboard-grid-two">
          <Card className="span-7">
            <CardHeader title="Проблема и цель MVP" subtitle="Как сформулировано в исходной таблице" action={<SourceTag />} />
            <div className="overview-block">
              <div className="overview-label">Проблема</div>
              <p>{project.problem}</p>
              <div className="overview-label">Цель прототипа</div>
              <p>{project.goal}</p>
              <div className="overview-label">Тип задачи CV</div>
              <p>{project.cvType}</p>
            </div>
          </Card>
          <Card className="span-5">
            <CardHeader title="Приоритеты функций" subtitle="Порядок внедрения в первой версии" />
            <div className="priority-list">
              {project.priorities.map((pr) => (
                <div className="priority-row" key={pr.num}>
                  <span className="priority-num">{pr.num}</span>
                  <div><strong>{pr.title}</strong><span>{pr.level}</span></div>
                </div>
              ))}
            </div>
          </Card>
          <Card className="span-7">
            <CardHeader title="Последние находки" subtitle={`${projectFindings.length} объектов в демонстрационном реестре`} action={<QuickLink to={`/project/${project.num}/findings`} label="Все находки" />} />
            <div className="recent-list">
              {projectFindings.slice(0, 4).map((f) => (
                <Link to={`/project/${project.num}/findings/${f.id}`} className="recent-item" key={f.id}>
                  <div className="recent-thumb"><ProjectScene variant="after" highlight={false} /></div>
                  <div className="recent-info">
                    <div className="recent-title">{f.title}</div>
                    <div className="recent-meta">{f.plot} · {f.date}</div>
                  </div>
                  <StatusBadge status={f.status} />
                </Link>
              ))}
            </div>
          </Card>
          <Card className="span-5">
            <CardHeader title="Как работает сервис" subtitle="Первые шаги сценария" action={<QuickLink to={`/project/${project.num}`} label="Сценарий" />} />
            <div className="mini-stage-list">
              {project.scenario.slice(0, 5).map((step, i) => (
                <div className="mini-stage" key={i}>
                  <span className="stage-check">{String(i + 1).padStart(2, '0')}</span>
                  <div><strong>{step}</strong></div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === 'classes' && (
        <div className="dashboard-grid-two">
          <Card className="span-7">
            <CardHeader title="Классы для разметки" subtitle="Кодовые имена и описания из таблицы" action={<SourceTag />} />
            <div className="class-grid">
              {project.classes.map((c) => (
                <div className="class-card" key={c.code}>
                  <div className="class-card-top"><code>{c.code}</code>{c.group && <span className="mini-tag">{c.group}</span>}</div>
                  <p>{c.description}</p>
                </div>
              ))}
            </div>
          </Card>
          <Card className="span-5">
            <CardHeader title="Целевые метрики" subtitle="Ориентиры, зафиксированные в таблице" />
            <div className="metric-list">
              {project.metrics.map((m) => (
                <div className="metric-item" key={m.raw}>
                  <div className="metric-item-top"><span>{m.label}</span><strong>{m.op} {m.value}</strong></div>
                  <p>{m.raw}</p>
                </div>
              ))}
            </div>
            <div className="metric-note">Значения — ориентиры; уточняются по итогам пилотной съёмки и согласования с куратором.</div>
          </Card>
        </div>
      )}

      {tab === 'scenario' && (
        <Card>
          <CardHeader title="Сценарий первой версии" subtitle="Минимальный сквозной сценарий, который должен воспроизводиться на реальном объекте" action={<SourceTag />} />
          <div className="pipeline">
            {project.scenario.map((step, i) => (
              <div className="pipeline-step" key={i}>
                <div className="pipeline-index">{String(i + 1).padStart(2, '0')}</div>
                <p>{step}</p>
                {i < project.scenario.length - 1 && <ArrowRight className="pipeline-arrow" size={17} />}
              </div>
            ))}
          </div>
          <div className="artifact-card">
            <div className="artifact-icon"><Target size={22} /></div>
            <div><strong>Результат / артефакт</strong><p>{project.artifacts}</p></div>
          </div>
        </Card>
      )}

      {tab === 'stack' && (
        <div className="dashboard-grid-two">
          <Card className="span-7">
            <CardHeader title="Технологический стек" subtitle="Инструменты по ТЗ и дополнительные ориентиры" action={<SourceTag />} />
            <div className="stack-list">
              {project.tools.map((tool, i) => (
                <div className="stack-item" key={i}>
                  <div className="stack-icon">{i === 0 ? <ClipboardList size={17} /> : <Database size={17} />}</div>
                  <ExpandableText text={tool} limit={260} />
                </div>
              ))}
            </div>
          </Card>
          <Card className="span-5">
            <CardHeader title="Источники данных" subtitle="Собственная съёмка и открытые наборы" />
            <BulletList items={project.sources} />
            <div className="source-line"><SourceTag /> Источник: лист «Задачи» Excel-файла</div>
            <Link to="/cadastre" className="btn btn--ghost btn--block" style={{ marginTop: 12 }}><ExternalLink size={15} /> Проверить в кадастре</Link>
          </Card>
        </div>
      )}

      {tab === 'questions' && (
        <Card>
          <CardHeader title="Что уточняется по ходу проекта" subtitle="Вопросы, адресованные куратору и заказчику" action={<SourceTag />} />
          <div className="question-grid">
            {project.openQuestions.map((q, i) => (
              <div className="question-card" key={i}>
                <span className="question-num">0{i + 1}</span>
                <p>{q}</p>
                <span className="question-status">Ожидает уточнения</span>
              </div>
            ))}
          </div>
        </Card>
      )}
      <PageFooter />
    </div>
  )
}

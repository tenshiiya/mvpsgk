import { BarChart3, Check, Download, FileBarChart, FileText, MapPinned, Plus, Printer, ShieldCheck } from 'lucide-react'
import { Card, CardHeader, PageFooter, PageHeader, SourceTag } from '../components'
import { getFindings } from '../findings'
import { projects } from '../projectData'
import { useToast } from '../toast'

const templates = [
  { icon: BarChart3, title: 'Сводный отчёт', desc: 'Статистика по проекту: объекты, классы, площади, метрики', color: '#0ea5a4' },
  { icon: MapPinned, title: 'ГИС-слой GeoJSON', desc: 'Контуры объектов с атрибутами и признаками', color: '#8b5cf6' },
  { icon: FileText, title: 'Для заказчика', desc: 'Формат по шаблону заказчика: DOCX / XLSX / PDF', color: '#f59e0b' },
  { icon: ShieldCheck, title: 'Экспертное заключение', desc: 'Метрики модели, примеры ошибок, ограничения', color: '#22c55e' },
]

const reports = [
  { id: 'RPT-2026-118', name: 'Сводный отчёт · самовольные постройки · ноябрь 2026', date: '30.11.2026', format: 'PDF', size: '4,8 МБ', status: 'Готов', project: '1' },
  { id: 'RPT-2026-117', name: 'Слой строений с атрибутами · Северный, 47', date: '29.11.2026', format: 'GeoJSON', size: '186 КБ', status: 'Готов', project: '1' },
  { id: 'RPT-2026-114', name: 'Отчёт о метриках базовой модели', date: '26.11.2026', format: 'DOCX', size: '1,2 МБ', status: 'Готов', project: '1' },
]

export default function Reports() {
  const toast = useToast()

  function exportReport(name: string) {
    const payload = {
      report: name,
      project: 'TASK-01',
      generatedAt: new Date().toISOString(),
      findings: getFindings('1'),
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `report-${Date.now()}.json`
    link.click()
    URL.revokeObjectURL(url)
    toast('Отчёт экспортирован в JSON')
  }

  return (
    <div className="page">
      <PageHeader
        title="Отчёты и артефакты"
        subtitle="Документы по результатам мониторинга и результаты сценариев первой версии"
        actions={<>
          <button className="btn btn--ghost" onClick={() => window.print()}><Printer size={16} /> Печать</button>
          <button className="btn btn--primary"><Plus size={17} /> Создать отчёт</button>
        </>}
      />

      <div className="reports-intro">
        <div className="reports-icon"><FileBarChart size={28} /></div>
        <div><h2>Результаты по шаблону заказчика</h2><p>Отчёты формируются из данных детекции и содержат снимки, координаты, площади, метрики модели и историю рассмотрения находок.</p></div>
        <div className="reports-count"><strong>{reports.length}</strong><span>отчёта в реестре</span></div>
      </div>

      <div className="template-grid">
        {templates.map((t) => (
          <Card className="template-card" key={t.title}>
            <div className="template-icon" style={{ color: t.color, background: `${t.color}18` }}><t.icon size={22} /></div>
            <h3>{t.title}</h3><p>{t.desc}</p>
            <button className="template-btn">Сформировать <Plus size={15} /></button>
          </Card>
        ))}
      </div>

      <Card className="table-card">
        <CardHeader title="Сформированные отчёты" subtitle="Последние документы системы" action={<SourceTag />} />
        <div className="table-scroll">
          <table className="data-table">
            <thead><tr><th>№ отчёта</th><th>Наименование</th><th>Проект</th><th>Дата</th><th>Формат</th><th>Размер</th><th>Статус</th><th /></tr></thead>
            <tbody>
              {reports.map((r) => {
                const p = projects.find((x) => x.num === r.project)!
                return (
                  <tr key={r.id}>
                    <td><span className="case-id">{r.id}</span></td>
                    <td><div className="cell-title">{r.name}</div></td>
                    <td><span className="mini-tag" style={{ background: p.soft, color: p.accent }}>{p.code}</span></td>
                    <td>{r.date}</td><td>{r.format}</td><td>{r.size}</td>
                    <td><span className={`report-status ${r.status === 'Готов' ? 'ready' : ''}`}>{r.status === 'Готов' ? <Check size={13} /> : <span className="mini-spinner" />} {r.status}</span></td>
                    <td className="report-actions">
                      <button className="icon-btn" title="Экспорт JSON" disabled={r.status !== 'Готов'} onClick={() => exportReport(r.name)}><Download size={16} /></button>
                      <button className="icon-btn" title="Печать" disabled={r.status !== 'Готов'} onClick={() => window.print()}><Printer size={16} /></button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="artifacts-card">
        <CardHeader title="Артефакты по проектам" subtitle="Что должно получиться в результате первой версии" />
        <div className="artifact-grid">
          {projects.map((p) => <div className="artifact-item" key={p.num} style={{ ['--accent' as string]: p.accent }}><span className="project-dot" /><div><strong>{p.code}</strong><p>{p.artifacts}</p></div></div>)}
        </div>
      </Card>
      <PageFooter />
    </div>
  )
}

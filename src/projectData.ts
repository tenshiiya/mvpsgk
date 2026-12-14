import excel from './excelData.json'

type RawTask = Record<string, string>

export interface ClassItem {
  group: string
  code: string
  description: string
}

export interface Metric {
  label: string
  op: string
  value: string
  raw: string
}

export interface Priority {
  num: number
  title: string
  level: string
}

export interface KeyValue {
  key: string
  value: string
}

export interface Project {
  num: string
  code: string
  title: string
  short: string
  accent: string
  soft: string
  customer: string
  problem: string
  goal: string
  cvType: string
  inputs: KeyValue[]
  sources: string[]
  classes: ClassItem[]
  tools: string[]
  metrics: Metric[]
  priorities: Priority[]
  scenario: string[]
  artifacts: string
  openQuestions: string[]
  complexity: number
  team: string
  weeks: number
}

// В этой версии приложения остаётся только задача 1 — детекция самовольных построек.
const TASK_NUM = '1'

const tasks = (excel.tasks as unknown as RawTask[]).filter((t) => t['№'] === TASK_NUM)

function lines(text: string): string[] {
  return text.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
}

function parseClasses(text: string): ClassItem[] {
  return lines(text).flatMap((line) => {
    let group = ''
    let rest = line.replace(/;$/, '')
    const colon = rest.indexOf(':')
    if (colon > -1) {
      group = rest.slice(0, colon).trim()
      rest = rest.slice(colon + 1).trim()
    }
    return rest.split(';').map((part) => {
      const item = part.trim()
      const dash = item.indexOf('—')
      const code = (dash > -1 ? item.slice(0, dash) : item).trim()
      const description = (dash > -1 ? item.slice(dash + 1) : '').trim()
      return { group, code, description }
    })
  }).filter((c) => c.code)
}

function parseMetrics(text: string): Metric[] {
  return lines(text).map((line) => {
    const match = line.match(/^(.+?)\s*([≥≤])\s*(.+)$/)
    if (!match) return { label: line, op: '', value: '', raw: line }
    return {
      label: match[1].trim().replace(/^\d+\.\s*/, ''),
      op: match[2],
      value: match[3].trim(),
      raw: line,
    }
  })
}

function parsePriorities(text: string): Priority[] {
  return lines(text).map((line) => {
    const match = line.match(/^(\d+)\.\s*(.+?)\s*—\s*(.+?)\.?$/)
    if (!match) return { num: 0, title: line, level: '' }
    return { num: Number(match[1]), title: match[2].trim(), level: match[3].trim() }
  })
}

function parseKV(text: string): KeyValue[] {
  return lines(text).map((line) => {
    const idx = line.indexOf(':')
    if (idx < 1) return { key: '', value: line }
    return { key: line.slice(0, idx).trim(), value: line.slice(idx + 1).trim() }
  })
}

const accents: Record<string, { accent: string; soft: string; short: string }> = {
  '1': { accent: '#0ea5a4', soft: '#e3f6f4', short: 'Самовольные постройки' },
}

export const projects: Project[] = tasks.map((t) => {
  const num = t['№']
  const meta = accents[num] ?? accents['1']
  const goalText = t['Проблема и цель MVP']
  const split = goalText.split('Цель:')
  const problem = (split[0]?.replace(/^Проблема:\s*/, '') ?? '').trim()
  const goal = (split[1] ?? '').trim()

  return {
    num,
    code: `TASK-${num.padStart(2, '0')}`,
    title: t['Название'],
    short: meta.short,
    accent: meta.accent,
    soft: meta.soft,
    customer: t['Заказчик / потребитель (потенциальный)'],
    problem,
    goal,
    cvType: t['Тип задачи CV'],
    inputs: parseKV(t['Входные данные (БПЛА, сенсоры, высота/GSD, RGB/мультиспектр/тепло)']),
    sources: lines(t['Источники данных (собственная съёмка + открытые датасеты)']),
    classes: parseClasses(t['Классы для разметки']),
    tools: lines(t['Инструменты (технологический стек)']),
    metrics: parseMetrics(t['Метрики и целевые значения (ориентир)']),
    priorities: parsePriorities(t['Функции по приоритетам (как в ТЗ) / реализуемость']),
    scenario: t['Сценарий первой версии'].split('→').map((s) => s.trim()).filter(Boolean),
    artifacts: t['Результат / артефакт'],
    openQuestions: lines(t['Что уточняется по ходу проекта']),
    complexity: Number(t['Сложность (1–3)']) || 1,
    team: t['Команда (чел.)'],
    weeks: Number(t['Срок (нед.)']) || 0,
  }
})

export const getProject = (num?: string): Project =>
  projects.find((p) => p.num === num) ?? projects[0]

export type FindingStatus = 'new' | 'review' | 'confirmed' | 'rejected' | 'closed'

export interface Finding {
  id: string
  projectNum: string
  code: string
  className: string
  title: string
  plot: string
  cadastral: string
  district: string
  date: string
  time: string
  area: number
  confidence: number
  sensor: string
  altitude: number
  coords: string
  description: string
  status: FindingStatus
  inspector: string | null
  priority: 'Высокая' | 'Средняя' | 'Низкая'
  extra?: string
}

export const statusMeta: Record<FindingStatus, { label: string; tone: 'danger' | 'warning' | 'info' | 'success' | 'neutral' }> = {
  new: { label: 'Новое', tone: 'danger' },
  review: { label: 'На проверке', tone: 'warning' },
  confirmed: { label: 'Подтверждено', tone: 'info' },
  rejected: { label: 'Ложное срабатывание', tone: 'neutral' },
  closed: { label: 'Закрыто', tone: 'success' },
}

const demoFindings: Finding[] = [
  { id: 'B-0148', projectNum: '1', code: 'building', className: 'Капитальное строение', title: 'Новое капитальное сооружение в границах участка без сведений в кадастре', plot: 'Северный, 47', cadastral: '50:08:0010402:117', district: 'Ставропольский р-н', date: '28.11.2026', time: '11:42', area: 84.6, confidence: 96, sensor: 'RGB · Mavic 3 Enterprise RTK', altitude: 92, coords: '45.1024° N, 41.5981° E', description: 'На ортофотоплане по результатам облёта 28.11.2026 выявлено капитальное строение размером 12,4 × 6,8 м. Контур не пересекает границу ЗУ, однако объект отсутствует в кадастровом слое. Требуется проверка наличия разрешения на строительство.', status: 'new', inspector: null, priority: 'Высокая' },
  { id: 'B-0147', projectNum: '1', code: 'fence', className: 'Ограждение', title: 'Ограждение выходит за границу земельного участка', plot: 'Ясенево, 12', cadastral: '50:08:0021301:44', district: 'Ставропольский р-н', date: '27.11.2026', time: '09:18', area: 38.2, confidence: 89, sensor: 'RGB · Mavic 3 Enterprise RTK', altitude: 78, coords: '45.1187° N, 41.5732° E', description: 'Линия ограждения смещена относительно кадастровой границы на 1,8–2,4 м по северной стороне участка. Отклонение зафиксировано по пересечению векторного слоя ограждения с контуром ЗУ.', status: 'review', inspector: 'Иванова М. С.', priority: 'Средняя' },
  { id: 'B-0146', projectNum: '1', code: 'light_structure', className: 'Хозпостройка / навес', title: 'Лёгкая постройка (теплица) без сведений в слое строений', plot: 'Заречье, 8', cadastral: '50:11:0003204:201', district: 'Ставропольский р-н', date: '26.11.2026', time: '14:05', area: 26.9, confidence: 91, sensor: 'RGB · Mavic 3 Enterprise RTK', altitude: 105, coords: '45.0971° N, 41.6204° E', description: 'Сегментирован объект класса light_structure — теплица с металлическим каркасом. Площадь по контуру 26,9 м². В кадастровом слое строений отсутствует.', status: 'confirmed', inspector: 'Петров А. В.', priority: 'Средняя' },
  { id: 'B-0145', projectNum: '1', code: 'construction', className: 'Строительство / фундамент', title: 'Подготовленный фундамент под новое строение', plot: 'Ключевой, 31', cadastral: '50:08:0010901:62', district: 'Ставропольский р-н', date: '25.11.2026', time: '08:37', area: 152.4, confidence: 87, sensor: 'RGB · Mavic 3 Enterprise RTK', altitude: 86, coords: '45.1320° N, 41.6471° E', description: 'Обнаружена фундаментная плита и следы земляных работ. Класс construction определён по текстуре и геометрии контура. Рекомендуется повторный облёт для подтверждения этапа строительства.', status: 'new', inspector: null, priority: 'Высокая' },
  { id: 'B-0144', projectNum: '1', code: 'building', className: 'Капитальное строение', title: 'Строение, частично вышедшее за границу ЗУ', plot: 'Прибрежный, 5', cadastral: '50:16:0002103:15', district: 'Ставропольский р-н', date: '24.11.2026', time: '16:22', area: 19.7, confidence: 93, sensor: 'RGB · Mavic 3 Enterprise RTK', altitude: 110, coords: '45.0884° N, 41.6119° E', description: 'Контур строения пересекает восточную границу участка на 0,9 м. Признак «выход за границу ЗУ» подтверждён геоанализом в GeoPandas.', status: 'review', inspector: 'Соколов Д. И.', priority: 'Высокая' },
  { id: 'B-0143', projectNum: '1', code: 'light_structure', className: 'Хозпостройка / навес', title: 'Навес во дворе частного домовладения', plot: 'Дубки, 63', cadastral: '50:08:0030402:88', district: 'Ставропольский р-н', date: '22.11.2026', time: '10:51', area: 12.8, confidence: 78, sensor: 'RGB · Mavic 3 Enterprise RTK', altitude: 95, coords: '45.1098° N, 41.5902° E', description: 'Лёгкая постройка в тыльной части участка. Уверенность модели ниже пороговой — требуется ручная проверка оператора для исключения ложного срабатывания.', status: 'rejected', inspector: 'Иванова М. С.', priority: 'Низкая' },
  { id: 'B-0142', projectNum: '1', code: 'construction', className: 'Строительство / фундамент', title: 'Новая площадка с признаками начала строительства', plot: 'Полевой, 19', cadastral: '50:11:0007701:309', district: 'Ставропольский р-н', date: '21.11.2026', time: '13:14', area: 64.1, confidence: 84, sensor: 'RGB · Mavic 3 Enterprise RTK', altitude: 82, coords: '45.1266° N, 41.5583° E', description: 'Выровненная площадка с грузовым транспортом и строительными материалами. Автоматически отнесено к классу construction с рекомендацией повторного облёта.', status: 'confirmed', inspector: 'Петров А. В.', priority: 'Средняя' },
  { id: 'B-0141', projectNum: '1', code: 'fence', className: 'Ограждение', title: 'Ограждение по периметру садового участка', plot: 'Нива, 77', cadastral: '50:08:0041102:5', district: 'Ставропольский р-н', date: '19.11.2026', time: '07:46', area: 46.3, confidence: 72, sensor: 'RGB · Mavic 3 Enterprise RTK', altitude: 100, coords: '45.1421° N, 41.6297° E', description: 'Ограждение расположено внутри границ ЗУ. Признак нарушения не выявлен — объект оставлен в реестре как справочный.', status: 'closed', inspector: 'Соколов Д. И.', priority: 'Низкая' },
]

/**
 * Находки от реальной нейросети хранятся локально и подмешиваются
 * к демонстрационному реестру, чтобы быть доступными на всех страницах.
 */
const AI_FINDINGS_KEY = 'aerokontrol:ai-findings'

function loadAiFindings(): Finding[] {
  try {
    const raw = localStorage.getItem(AI_FINDINGS_KEY)
    return raw ? JSON.parse(raw) as Finding[] : []
  } catch {
    return []
  }
}

export const findings: Finding[] = [...demoFindings, ...loadAiFindings()]

export function addFindings(items: Finding[]) {
  if (!items.length) return
  const dynamic = [...items, ...loadAiFindings()]
  try {
    localStorage.setItem(AI_FINDINGS_KEY, JSON.stringify(dynamic))
  } catch {
    /* storage недоступен — найденное останется только в текущей сессии */
  }
  findings.unshift(...items)
}

export const getFindings = (projectNum: string) => findings.filter((f) => f.projectNum === projectNum)

/* Статусы проверки оператора сохраняются локально (как review_status в референсном проекте). */
const REVIEW_KEY = 'aerokontrol:reviews'

export function loadReviewStatuses(): Record<string, FindingStatus> {
  try {
    const raw = localStorage.getItem(REVIEW_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

export function saveReviewStatus(id: string, status: FindingStatus) {
  try {
    const next = { ...loadReviewStatuses(), [id]: status }
    localStorage.setItem(REVIEW_KEY, JSON.stringify(next))
  } catch {
    /* storage unavailable */
  }
}

export function effectiveStatus(finding: Finding): FindingStatus {
  return loadReviewStatuses()[finding.id] ?? finding.status
}

export interface MapArea {
  id: string
  name: string
  x: number
  y: number
  w: number
  h: number
  state: 'alert' | 'watch' | 'clear'
  meta: string
}

export const mapAreas: Record<string, MapArea[]> = {
  '1': [
    { id: 'a1', name: 'Северный, 47', x: 110, y: 90, w: 160, h: 108, state: 'alert', meta: '2 строения · 1 вне ЗУ' },
    { id: 'a2', name: 'Ясенево, 12', x: 320, y: 84, w: 128, h: 96, state: 'watch', meta: 'ограждение · отклонение' },
    { id: 'a3', name: 'Заречье, 8', x: 500, y: 112, w: 168, h: 116, state: 'alert', meta: 'теплица · нет в слое' },
    { id: 'a4', name: 'Ключевой, 31', x: 132, y: 260, w: 148, h: 100, state: 'alert', meta: 'фундамент · нет в слое' },
    { id: 'a5', name: 'Прибрежный, 5', x: 332, y: 244, w: 120, h: 92, state: 'watch', meta: 'выход за границу' },
    { id: 'a6', name: 'Дубки, 63', x: 504, y: 286, w: 158, h: 108, state: 'clear', meta: 'проверено' },
    { id: 'a7', name: 'Полевой, 19', x: 148, y: 418, w: 138, h: 94, state: 'watch', meta: 'стройплощадка' },
    { id: 'a8', name: 'Нива, 77', x: 516, y: 454, w: 170, h: 106, state: 'clear', meta: 'без нарушений' },
  ],
}

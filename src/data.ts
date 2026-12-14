export type ViolationStatus =
  | 'new'
  | 'review'
  | 'confirmed'
  | 'rejected'
  | 'closed'

export type ViolationType =
  | 'construction'
  | 'extension'
  | 'fence'
  | 'earthworks'
  | 'demolition'

export interface Violation {
  id: string
  title: string
  plot: string
  cadastral: string
  district: string
  type: ViolationType
  status: ViolationStatus
  date: string
  time: string
  area: number
  confidence: number
  drone: string
  altitude: number
  coords: string
  description: string
  inspector: string | null
  source: string
}

export interface Plot {
  id: string
  name: string
  cadastral: string
  area: number
  owner: string
  status: 'clear' | 'attention' | 'violation'
  lastFlight: string
  x: number
  y: number
  w: number
  h: number
  labelX: number
  labelY: number
}

export const statusMeta: Record<
  ViolationStatus,
  { label: string; tone: 'danger' | 'warning' | 'info' | 'success' | 'neutral' }
> = {
  new: { label: 'Новое', tone: 'danger' },
  review: { label: 'На проверке', tone: 'warning' },
  confirmed: { label: 'Подтверждено', tone: 'info' },
  rejected: { label: 'Ложное срабатывание', tone: 'neutral' },
  closed: { label: 'Закрыто', tone: 'success' },
}

export const typeMeta: Record<ViolationType, string> = {
  construction: 'Самовольная постройка',
  extension: 'Расширение здания',
  fence: 'Ограждение / забор',
  earthworks: 'Земляные работы',
  demolition: 'Снос сооружения',
}

export const violations: Violation[] = [
  {
    id: 'AR-2026-0148',
    title: 'Новое капитальное сооружение на земельном участке',
    plot: 'Участок 47 «Северный»',
    cadastral: '50:08:0010402:117',
    district: 'Домодедовский р-н',
    type: 'construction',
    status: 'new',
    date: '28.11.2026',
    time: '11:42',
    area: 84.6,
    confidence: 96,
    drone: 'DJI Matrice 350 RTK',
    altitude: 92,
    coords: '55.431204° N, 37.782611° E',
    description:
      'На основании сравнения ортофотопланов от 14.10.2026 и 28.11.2026 на территории участка зафиксировано появление нового капитального сооружения размером 12,4 × 6,8 м с признаками фундаментной плиты. Объект отсутствует в разрешительной документации.',
    inspector: null,
    source: 'Ортофотоплан, 2 см/пикс',
  },
  {
    id: 'AR-2026-0147',
    title: 'Возведение ограждения по границе участка',
    plot: 'Участок 12 «Ясенево»',
    cadastral: '50:08:0021301:44',
    district: 'Ленинский р-н',
    type: 'fence',
    status: 'review',
    date: '27.11.2026',
    time: '09:18',
    area: 38.2,
    confidence: 89,
    drone: 'DJI Mavic 3 Enterprise',
    altitude: 78,
    coords: '55.572104° N, 37.502318° E',
    description:
      'Обнаружено возведение сплошного ограждения вдоль северной границы участка. Протяжённость — 46 м, высота по тени — около 2,4 м. Требуется проверка соответствия градостроительному регламенту.',
    inspector: 'Иванова М. С.',
    source: 'Ортофотоплан, 3 см/пикс',
  },
  {
    id: 'AR-2026-0146',
    title: 'Увеличение площади существующего здания',
    plot: 'Участок 8 «Заречье»',
    cadastral: '50:11:0003204:201',
    district: 'Одинцовский р-н',
    type: 'extension',
    status: 'confirmed',
    date: '26.11.2026',
    time: '14:05',
    area: 26.9,
    confidence: 93,
    drone: 'DJI Matrice 350 RTK',
    altitude: 105,
    coords: '55.680114° N, 37.286502° E',
    description:
      'Зафиксирована пристройка к восточному фасаду основного здания. Новая часть имеет общий контур с существующей постройкой и отличается по спектральным характеристикам кровельного материала.',
    inspector: 'Петров А. В.',
    source: 'Ортофотоплан, 2 см/пикс',
  },
  {
    id: 'AR-2026-0145',
    title: 'Проведение земляных работ вне разрешённой зоны',
    plot: 'Участок 31 «Ключевой»',
    cadastral: '50:08:0010901:62',
    district: 'Домодедовский р-н',
    type: 'earthworks',
    status: 'new',
    date: '25.11.2026',
    time: '08:37',
    area: 152.4,
    confidence: 87,
    drone: 'DJI Mavic 3 Enterprise',
    altitude: 86,
    coords: '55.399826° N, 37.810947° E',
    description:
      'На участке выявлена перекопанная площадь с движением грузового транспорта. Изменение рельефа зафиксировано на площади 152,4 м² за период между облётами.',
    inspector: null,
    source: 'Ортофотоплан, 4 см/пикс',
  },
  {
    id: 'AR-2026-0144',
    title: 'Новое сооружение в охранной зоне',
    plot: 'Участок 5 «Прибрежный»',
    cadastral: '50:16:0002103:15',
    district: 'Красногорский р-н',
    type: 'construction',
    status: 'review',
    date: '24.11.2026',
    time: '16:22',
    area: 19.7,
    confidence: 91,
    drone: 'DJI Matrice 350 RTK',
    altitude: 110,
    coords: '55.820473° N, 37.331628° E',
    description:
      'Обнаружено сооружение в пределах охранной зоны инженерных коммуникаций. Необходима координация с владельцем коммуникаций.',
    inspector: 'Соколов Д. И.',
    source: 'Ортофотоплан, 2 см/пикс',
  },
  {
    id: 'AR-2026-0143',
    title: 'Снос существующего строения',
    plot: 'Участок 63 «Дубки»',
    cadastral: '50:08:0030402:88',
    district: 'Подольский р-н',
    type: 'demolition',
    status: 'closed',
    date: '22.11.2026',
    time: '10:51',
    area: 64.1,
    confidence: 84,
    drone: 'DJI Mavic 3 Enterprise',
    altitude: 95,
    coords: '55.447103° N, 37.543921° E',
    description:
      'Зафиксирован демонтаж строения, учтённого в кадастре. Сведения переданы в Росреестр для актуализации данных.',
    inspector: 'Иванова М. С.',
    source: 'Ортофотоплан, 3 см/пикс',
  },
  {
    id: 'AR-2026-0142',
    title: 'Самовольная постройка хозяйственного блока',
    plot: 'Участок 19 «Полевой»',
    cadastral: '50:11:0007701:309',
    district: 'Одинцовский р-н',
    type: 'construction',
    status: 'confirmed',
    date: '21.11.2026',
    time: '13:14',
    area: 12.8,
    confidence: 78,
    drone: 'DJI Mavic 3 Enterprise',
    altitude: 82,
    coords: '55.664201° N, 37.207843° E',
    description:
      'Выявлен новый хозяйственный блок площадью 12,8 м² в тыльной части участка. Требуется подтверждение права собственности.',
    inspector: 'Петров А. В.',
    source: 'Ортофотоплан, 4 см/пикс',
  },
  {
    id: 'AR-2026-0141',
    title: 'Изменение контура ограждения',
    plot: 'Участок 24 «Сосновый»',
    cadastral: '50:08:0028801:73',
    district: 'Ленинский р-н',
    type: 'fence',
    status: 'rejected',
    date: '19.11.2026',
    time: '07:46',
    area: 8.4,
    confidence: 62,
    drone: 'DJI Matrice 350 RTK',
    altitude: 100,
    coords: '55.558312° N, 37.489201° E',
    description:
      'Автоматическим алгоритмом зафиксировано смещение линии ограждения. При ручной проверке установлено сезонное смещение тени — ложное срабатывание.',
    inspector: 'Соколов Д. И.',
    source: 'Ортофотоплан, 2 см/пикс',
  },
  {
    id: 'AR-2026-0140',
    title: 'Новая постройка на сельскохозяйственных землях',
    plot: 'Участок 77 «Нива»',
    cadastral: '50:08:0041102:5',
    district: 'Подольский р-н',
    type: 'construction',
    status: 'new',
    date: '18.11.2026',
    time: '12:09',
    area: 210.5,
    confidence: 94,
    drone: 'DJI Matrice 350 RTK',
    altitude: 120,
    coords: '55.419820° N, 37.588104° E',
    description:
      'На землях сельскохозяйственного назначения обнаружено сооружение площадью более 200 м². Признаки капитальной застройки выражены явно.',
    inspector: null,
    source: 'Ортофотоплан, 3 см/пикс',
  },
  {
    id: 'AR-2026-0139',
    title: 'Расширение площади застройки',
    plot: 'Участок 3 «Ручей»',
    cadastral: '50:16:0004403:118',
    district: 'Красногорский р-н',
    type: 'extension',
    status: 'review',
    date: '16.11.2026',
    time: '15:33',
    area: 31.6,
    confidence: 81,
    drone: 'DJI Mavic 3 Enterprise',
    altitude: 88,
    coords: '55.837204° N, 37.390127° E',
    description:
      'Выявлено увеличение застроенной площади за счёт возведения навеса с южной стороны здания.',
    inspector: 'Иванова М. С.',
    source: 'Ортофотоплан, 3 см/пикс',
  },
  {
    id: 'AR-2026-0138',
    title: 'Земляные работы в охранной зоне',
    plot: 'Участок 41 «Луг»',
    cadastral: '50:11:0001202:47',
    district: 'Одинцовский р-н',
    type: 'earthworks',
    status: 'confirmed',
    date: '14.11.2026',
    time: '09:57',
    area: 76.3,
    confidence: 90,
    drone: 'DJI Matrice 350 RTK',
    altitude: 102,
    coords: '55.702311° N, 37.250638° E',
    description:
      'Зафиксирована подготовка строительной площадки в охранной зоне газопровода. Материалы направлены в профильное ведомство.',
    inspector: 'Петров А. В.',
    source: 'Ортофотоплан, 2 см/пикс',
  },
  {
    id: 'AR-2026-0137',
    title: 'Появление временной постройки',
    plot: 'Участок 56 «Сад»',
    cadastral: '50:08:0037701:26',
    district: 'Домодедовский р-н',
    type: 'construction',
    status: 'closed',
    date: '12.11.2026',
    time: '11:26',
    area: 6.2,
    confidence: 73,
    drone: 'DJI Mavic 3 Enterprise',
    altitude: 76,
    coords: '55.386412° N, 37.742091° E',
    description:
      'Обнаружена временная постройка, демонтированная собственником после предостережения. Дело закрыто.',
    inspector: 'Соколов Д. И.',
    source: 'Ортофотоплан, 4 см/пикс',
  },
]

export const plots: Plot[] = [
  { id: 'p1', name: 'Северный, 47', cadastral: '50:08:0010402:117', area: 1.24, owner: 'ООО «Север»', status: 'violation', lastFlight: '28.11.2026', x: 120, y: 110, w: 150, h: 104, labelX: 195, labelY: 162 },
  { id: 'p2', name: 'Ясенево, 12', cadastral: '50:08:0021301:44', area: 0.86, owner: 'Частное лицо', status: 'attention', lastFlight: '27.11.2026', x: 320, y: 96, w: 122, h: 92, labelX: 381, labelY: 142 },
  { id: 'p3', name: 'Заречье, 8', cadastral: '50:11:0003204:201', area: 2.10, owner: 'ИП Громов', status: 'violation', lastFlight: '26.11.2026', x: 490, y: 120, w: 168, h: 118, labelX: 574, labelY: 179 },
  { id: 'p4', name: 'Ключевой, 31', cadastral: '50:08:0010901:62', area: 1.45, owner: 'ООО «Агро-Юг»', status: 'violation', lastFlight: '25.11.2026', x: 142, y: 266, w: 140, h: 96, labelX: 212, labelY: 314 },
  { id: 'p5', name: 'Прибрежный, 5', cadastral: '50:16:0002103:15', area: 0.64, owner: 'Частное лицо', status: 'attention', lastFlight: '24.11.2026', x: 336, y: 248, w: 116, h: 88, labelX: 394, labelY: 292 },
  { id: 'p6', name: 'Дубки, 63', cadastral: '50:08:0030402:88', area: 1.82, owner: 'ООО «Дубки»', status: 'clear', lastFlight: '22.11.2026', x: 506, y: 290, w: 158, h: 110, labelX: 585, labelY: 345 },
  { id: 'p7', name: 'Полевой, 19', cadastral: '50:11:0007701:309', area: 0.92, owner: 'Частное лицо', status: 'attention', lastFlight: '21.11.2026', x: 155, y: 420, w: 132, h: 92, labelX: 221, labelY: 466 },
  { id: 'p8', name: 'Сосновый, 24', cadastral: '50:08:0028801:73', area: 1.16, owner: 'ООО «Лес»', status: 'clear', lastFlight: '19.11.2026', x: 340, y: 400, w: 128, h: 98, labelX: 404, labelY: 449 },
  { id: 'p9', name: 'Нива, 77', cadastral: '50:08:0041102:5', area: 3.40, owner: 'КФХ «Нива»', status: 'violation', lastFlight: '18.11.2026', x: 520, y: 460, w: 170, h: 106, labelX: 605, labelY: 513 },
]

export const monthlyStats = [
  { month: 'Июн', violations: 12, inspected: 84 },
  { month: 'Июл', violations: 18, inspected: 102 },
  { month: 'Авг', violations: 14, inspected: 118 },
  { month: 'Сен', violations: 23, inspected: 131 },
  { month: 'Окт', violations: 19, inspected: 126 },
  { month: 'Ноя', violations: 28, inspected: 154 },
]

export const flightHistory = [
  { date: '28.11.2026', plot: 'Северный, 47', duration: '24 мин', area: '1,24 км²', status: 'done' },
  { date: '27.11.2026', plot: 'Ясенево, 12', duration: '18 мин', area: '0,86 км²', status: 'done' },
  { date: '26.11.2026', plot: 'Заречье, 8', duration: '31 мин', area: '2,10 км²', status: 'done' },
  { date: '30.11.2026', plot: 'Нива, 77', duration: '—', area: '3,40 км²', status: 'planned' },
]

export const timeline = [
  { date: '28.11.2026, 11:42', title: 'Обнаружено изменение', text: 'Алгоритм сравнения выявил новый объект на изображении с уверенностью 96 %. Снимок получен с БПЛА DJI Matrice 350 RTK.', kind: 'detect' as const },
  { date: '28.11.2026, 12:03', title: 'Создано дело', text: 'Дело AR-2026-0148 зарегистрировано в системе и направлено ответственному специалисту.', kind: 'info' as const },
  { date: '28.11.2026, 15:20', title: 'Снимок проверен оператором', text: 'Оператор подтвердил наличие капитального сооружения, исключив влияние теней и сезонной растительности.', kind: 'info' as const },
  { date: '29.11.2026, 09:10', title: 'Направлен запрос', text: 'Запрошена информация о наличии разрешения на строительство в ответственный орган.', kind: 'action' as const },
]

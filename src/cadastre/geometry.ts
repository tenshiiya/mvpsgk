// Разбор КПТ и расчёт пересечений из SGK-MVP/cadastre_local.js.
import clipping, { type MultiPolygon, type Pair, type Polygon, type Ring } from 'polygon-clipping'
import proj4 from 'proj4'

export type AreaGeometry = { type: 'Polygon'; coordinates: Polygon } | { type: 'MultiPolygon'; coordinates: MultiPolygon }
export type Bounds = [west: number, south: number, east: number, north: number]
export type Parcel = {
  type: 'Feature'
  geometry: AreaGeometry
  bbox: Bounds
  properties: {
    cadastral_number: string
    layer_name: string
    category: string
    vri: string
    address: string
    declared_area: number | null
  }
}

const MAX_PARCELS = 200_000
const polygons = (geometry: AreaGeometry) => geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
const utm = (zone: number, south = false) => `+proj=utm +zone=${zone}${south ? ' +south' : ''} +datum=WGS84 +units=m +no_defs`

export function intersects(a: Bounds, b: Bounds) {
  return a[0] <= b[2] && a[1] <= b[3] && a[2] >= b[0] && a[3] >= b[1]
}

function boundsOf(geometry: AreaGeometry): Bounds {
  let west = Infinity, south = Infinity, east = -Infinity, north = -Infinity
  for (const [outer] of polygons(geometry)) {
    for (const [x, y] of outer) {
      west = Math.min(west, x)
      south = Math.min(south, y)
      east = Math.max(east, x)
      north = Math.max(north, y)
    }
  }
  return [west, south, east, north]
}

function validateGeometry(geometry: AreaGeometry) {
  if (!geometry?.coordinates?.length) throw new Error('Пустой контур.')
  for (const polygon of polygons(geometry)) {
    if (!Array.isArray(polygon) || !polygon.length) throw new Error('Пустой полигон.')
    for (const ring of polygon) {
      if (!Array.isArray(ring) || ring.length < 3) throw new Error('Нужно минимум три вершины контура.')
      for (const point of ring) {
        if (!Array.isArray(point) || !Number.isFinite(point[0]) || !Number.isFinite(point[1]) || Math.abs(point[0]) > 180 || Math.abs(point[1]) > 90) {
          throw new Error('Проверьте систему координат. Ожидается WGS 84 (долгота, широта).')
        }
      }
      const last = ring[ring.length - 1]
      if (ring[0][0] !== last[0] || ring[0][1] !== last[1]) ring.push([...ring[0]])
      if (ring.length < 4) throw new Error('Нужно минимум три вершины контура.')
    }
  }
  return geometry
}

function readJson(text: string) {
  try {
    return JSON.parse(text)
  } catch {
    throw new Error('Не удалось прочитать GeoJSON. Проверьте формат файла.')
  }
}

export function parseContour(text: string): AreaGeometry {
  const payload = readJson(text)
  const candidates = payload?.type === 'FeatureCollection' ? payload.features : [payload]
  for (const item of candidates ?? []) {
    const geometry = item?.type === 'Feature' ? item.geometry : item
    if (geometry?.type === 'Polygon' || geometry?.type === 'MultiPolygon') return validateGeometry(geometry)
  }
  throw new Error('В файле нет контура Polygon или MultiPolygon.')
}

function parseGeoJson(text: string, layer_name: string): Parcel[] {
  const payload = readJson(text)
  const features = payload?.type === 'FeatureCollection' ? payload.features : [payload]
  if (!Array.isArray(features)) throw new Error('Ожидался GeoJSON FeatureCollection.')
  if (features.length > MAX_PARCELS) throw new Error('В файле слишком много участков.')
  const parcels: Parcel[] = []
  for (const feature of features) {
    const geometry = feature?.geometry
    if (geometry?.type !== 'Polygon' && geometry?.type !== 'MultiPolygon') continue
    const p = feature.properties
    const pick = (...keys: string[]) => {
      for (const key of keys) {
        const value = p?.[key] ?? p?.options?.[key]
        if (value != null && value !== '') return String(value).trim()
      }
      return ''
    }
    const cadastral_number = pick('cadastral_number', 'cad_number', 'cadNumber', 'kn', 'KAD_NOMER')
    if (!cadastral_number) continue
    validateGeometry(geometry)
    const area = Number(pick('declared_area', 'area', 'area_value'))
    parcels.push({
      type: 'Feature', geometry, bbox: boundsOf(geometry),
      properties: {
        cadastral_number, layer_name, category: pick('category', 'category_name'), address: pick('address', 'location'),
        vri: pick('vri', 'permitted_use', 'utilization'), declared_area: Number.isFinite(area) && area > 0 ? area : null,
      },
    })
  }
  if (!parcels.length) throw new Error('В файле нет полигонов с кадастровым номером (cadastral_number или cad_number).')
  return parcels
}

function blocks(xml: string, tag: string) {
  const pattern = new RegExp(`<(?:\\w+:)?${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:\\w+:)?${tag}>`, 'g')
  return Array.from(xml.matchAll(pattern), match => match[1])
}

function textOf(xml: string, tag: string) {
  return blocks(xml, tag)[0]?.replace(/<[^>]+>/g, '').trim() ?? ''
}

function parseKpt(xml: string, crs: string, layer_name: string): Parcel[] {
  const match = /^EPSG:(326|327)(\d{2})$/.exec(crs)
  if (crs !== 'EPSG:4326' && (!match || Number(match[2]) < 1 || Number(match[2]) > 60)) {
    throw new Error('Поддерживаются WGS 84 и UTM. Для МСК нужны официальные параметры пересчёта.')
  }
  const projection = match && proj4(utm(Number(match[2]), match[1] === '327'), 'EPSG:4326')
  const parcels: Parcel[] = []
  for (const record of blocks(xml, 'land_record')) {
    if (parcels.length >= MAX_PARCELS) throw new Error('В файле слишком много участков.')
    const cadastral_number = textOf(record, 'cad_number') || textOf(record, 'cadastral_number')
    if (!cadastral_number) continue
    const parts: MultiPolygon = []
    for (const contour of blocks(record, 'contour')) {
      const rings: Polygon = []
      for (const element of blocks(contour, 'spatial_element')) {
        const ring = blocks(element, 'ordinate').map(item => {
          // В КПТ X направлен на север, Y на восток.
          const point: Pair = [Number(textOf(item, 'y') || NaN), Number(textOf(item, 'x') || NaN)]
          return projection ? projection.forward(point) : point
        })
        if (ring.length >= 3) rings.push(ring)
      }
      if (rings.length) parts.push(rings)
    }
    if (!parts.length) continue
    const geometry = validateGeometry(parts.length === 1 ? { type: 'Polygon', coordinates: parts[0] } : { type: 'MultiPolygon', coordinates: parts })
    const valueOf = (tag: string) => textOf(blocks(record, tag)[0] || '', 'value')
    const area = Number(valueOf('area'))
    parcels.push({
      type: 'Feature', geometry, bbox: boundsOf(geometry),
      properties: {
        cadastral_number, layer_name, category: valueOf('category'), address: textOf(record, 'readable_address'),
        vri: textOf(record, 'by_document') || textOf(record, 'permitted_use'), declared_area: Number.isFinite(area) && area > 0 ? area : null,
      },
    })
  }
  if (!parcels.length) throw new Error('В XML не найдено участков (land_record) с координатами.')
  return parcels
}

export function parseCadastreFile(filename: string, text: string, crs = 'EPSG:4326', name = filename) {
  if (/\.xml$/i.test(filename)) return parseKpt(text, crs, name)
  if (/\.(geo)?json$/i.test(filename)) return parseGeoJson(text, name)
  throw new Error('Поддерживаются файлы .xml (КПТ), .geojson и .json.')
}

function transform(parts: MultiPolygon, convert: (point: Pair) => Pair): MultiPolygon {
  return parts.map(polygon => polygon.map(ring => ring.map(point => convert(point))))
}

// Сдвиг к первой вершине сохраняет точность для небольших контуров в UTM.
function ringMetrics(ring: Ring) {
  const [x, y] = ring[0]
  let twiceArea = 0, cx = 0, cy = 0
  for (let i = 1; i < ring.length; i++) {
    const ax = ring[i - 1][0] - x, ay = ring[i - 1][1] - y
    const bx = ring[i][0] - x, by = ring[i][1] - y
    const cross = ax * by - ay * bx
    twiceArea += cross
    cx += (ax + bx) * cross
    cy += (ay + by) * cross
  }
  return { area: Math.abs(twiceArea / 2), x: x + cx / (3 * twiceArea), y: y + cy / (3 * twiceArea) }
}

function metrics(parts: MultiPolygon) {
  let area = 0, x = 0, y = 0
  for (const polygon of parts) {
    polygon.forEach((ring, index) => {
      const m = ringMetrics(ring)
      if (!m.area) return
      const weight = index === 0 ? m.area : -m.area
      area += weight
      x += m.x * weight
      y += m.y * weight
    })
  }
  return { area, x: x / area, y: y / area }
}

export function intersectContour(geometry: AreaGeometry, candidates: Iterable<Parcel>) {
  const bounds = boundsOf(validateGeometry(geometry))
  const zone = Math.min(60, Math.floor(((bounds[0] + bounds[2]) / 2 + 180) / 6) + 1)
  const projection = proj4('EPSG:4326', utm(zone, bounds[1] + bounds[3] < 0))
  const projected = transform(polygons(geometry), projection.forward)
  const { area, x, y } = metrics(projected)
  if (!(area > 0) || !Number.isFinite(area)) throw new Error('Площадь контура равна нулю. Проверьте порядок вершин.')
  const [lon, lat] = projection.inverse([x, y])
  const parcels = []
  const overlaps: MultiPolygon[] = []
  for (const parcel of candidates) {
    if (!intersects(parcel.bbox, bounds)) continue
    const projectedParcel = transform(polygons(parcel.geometry), projection.forward)
    const overlap = clipping.intersection(projected, projectedParcel)
    const overlapArea = metrics(overlap).area
    if (overlapArea <= 0.5) continue
    overlaps.push(overlap)
    parcels.push({
      ...parcel.properties,
      area_m2: Math.round(overlapArea), share_percent: Math.round(overlapArea / area * 1000) / 10,
      geometry: { type: 'MultiPolygon' as const, coordinates: transform(overlap, projection.inverse) },
    })
  }
  parcels.sort((a, b) => b.area_m2 - a.area_m2)
  // Один и тот же участок может быть в нескольких слоях. Покрытие учитываем один раз.
  const covered = overlaps.length > 1 ? clipping.union(overlaps[0], ...overlaps.slice(1)) : overlaps[0] ?? []
  return {
    geometry, area_m2: Math.round(area), area_ha: Math.round(area / 100) / 100,
    center: { lat, lon }, crs: `UTM зона ${zone}`, parcels,
    uncovered_m2: Math.max(0, Math.round(area - metrics(covered).area)),
  }
}

export type ContourResult = ReturnType<typeof intersectContour>

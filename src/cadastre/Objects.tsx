import { MapPin } from 'lucide-react'
import { Badge } from '../components'
import { effectiveStatus, findings, statusMeta } from '../findings'
import type { Feature, MapObject } from './map'

const TITLES: Record<string, string> = {
  label: 'Объект', address: 'Адрес', descr: 'Описание', land_record_type: 'Тип объекта',
  category: 'Категория земель', category_name: 'Категория / класс', categoryName: 'Категория / класс',
  area: 'Площадь', area_value: 'Площадь', declared_area: 'Площадь по ЕГРН, м²', status: 'Статус',
  utilization: 'Вид использования', vri: 'Вид использования', updated: 'Обновлено', layer_name: 'Слой',
}

export async function searchNspd(query: string, thematicSearchId: string, signal: AbortSignal): Promise<Feature[]> {
  const params = new URLSearchParams({ query, thematicSearchId, CRS: 'EPSG:4326' })
  const response = await fetch(`https://nspd.gov.ru/api/geoportal/v2/search/geoportal?${params}`, {
    headers: { Accept: 'application/json' }, credentials: 'omit', signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
  })
  if (!response.ok) throw new Error('НСПД недоступен')
  const payload = await response.json()
  if (!Array.isArray(payload?.data?.features)) throw new Error('Некорректный ответ НСПД')
  return payload.data.features.filter((f: Feature) => f?.type === 'Feature' && f.properties).map((f: Feature) => ({
    ...f, properties: { ...f.properties.options as object, ...f.properties, layer_name: 'НСПД' },
  }))
}

// Демонстрационные границы показываем только для совпавших находок и не используем для расчётов.
export function demoMatches(query: string): Feature[] {
  const matches = findings.filter(f => [f.cadastral, f.plot, f.className].some(v => v.toLowerCase().includes(query.toLowerCase())))
  const features: Feature[] = []
  for (const f of matches) {
    const coords = f.coords.match(/([\d.]+)°\s*N,\s*([\d.]+)°\s*E/)
    if (!coords) continue
    const x = Number(coords[2]), y = Number(coords[1]), d = 0.0006
    features.push({
      type: 'Feature',
      geometry: { type: 'Polygon', coordinates: [[[x - d, y - d], [x + d, y - d], [x + d, y + d], [x - d, y + d], [x - d, y - d]]] },
      properties: {
        cad_number: f.cadastral, address: f.plot, category_name: f.className, area: `${f.area} м²`,
        status: statusMeta[effectiveStatus(f)].label, utilization: f.code, demo: true,
      },
    })
  }
  return features
}

function title(item: MapObject) {
  const p: Record<string, unknown> = item.properties
  return String(p.cad_number || p.cadastral_number || p.externalKey || p.label || p.address || p.category_name || p.categoryName || p.descr || 'Объект')
}

interface ObjectsProps {
  items: MapObject[]
  selected?: MapObject
  choose: (item: MapObject) => void
}

export function Objects({ items, selected, choose }: ObjectsProps) {
  const properties: Record<string, unknown> = selected?.properties ?? {}
  return (
    <div className="cadastre-object">
      {items.length > 1 && (
        <div className="cadastre-results">
          <div className="cadastre-results-heading"><strong>Результаты</strong><span>{items.length}</span></div>
          {items.map((item, index) => (
            <button key={index} className={`cadastre-result ${selected === item ? 'selected' : ''}`} onClick={() => choose(item)}>
              <strong>{title(item)}</strong><span>{String(item.properties.layer_name || 'Находки проекта')}</span>
            </button>
          ))}
        </div>
      )}
      {selected ? (
        <div className="cadastre-details">
          <div className="cadastre-object-title">{title(selected)}</div>
          {properties.demo === true && <Badge tone="warning">Демо-данные</Badge>}
          {Object.entries(TITLES).map(([key, label]) => {
            const value = properties[key]
            if (!value || typeof value === 'object' || String(value) === title(selected)) return null
            return <div className="cadastre-detail" key={key}><span>{label}</span><strong>{typeof value === 'number' ? value.toLocaleString('ru-RU') : String(value)}</strong></div>
          })}
        </div>
      ) : (
        <div className="cadastre-empty">
          <MapPin size={24} />
          <strong>Выберите участок на карте</strong>
          <span>Здесь появятся кадастровый номер, адрес и площадь участка.</span>
        </div>
      )}
    </div>
  )
}

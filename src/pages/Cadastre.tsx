import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { Search } from 'lucide-react'
import { Badge, Card, PageFooter, PageHeader, SourceTag } from '../components'
import { effectiveStatus, findings, statusMeta } from '../findings'
import { useToast } from '../toast'

const NSPD_WMS_URL = 'https://nspd.gov.ru/api/aeggis/v3/36048/wms'
const NSPD_SEARCH_URL = 'https://nspd.gov.ru/api/geoportal/v2/search/geoportal'

const TITLES: Record<string, string> = {
  cad_number: 'Кадастровый номер',
  cadastral_number: 'Кадастровый номер',
  externalKey: 'Кадастровый номер',
  label: 'Объект',
  address: 'Адрес',
  descr: 'Описание',
  land_record_type: 'Тип объекта',
  category_name: 'Категория / класс',
  categoryName: 'Категория / класс',
  area: 'Площадь',
  area_value: 'Площадь',
  status: 'Статус',
  utilization: 'Вид использования',
}
const PREFERRED = ['cad_number', 'cadastral_number', 'externalKey', 'label', 'address', 'descr', 'land_record_type', 'category_name', 'categoryName', 'area', 'area_value', 'status', 'utilization']

type Feature = GeoJSON.Feature<GeoJSON.Geometry, Record<string, unknown>>
type Collection = GeoJSON.FeatureCollection<GeoJSON.Geometry, Record<string, unknown>>

function parseCoords(value: string): [number, number] {
  const match = value.match(/([\d.]+)°\s*N,\s*([\d.]+)°\s*E/)
  return match ? [Number(match[2]), Number(match[1])] : [41.6, 45.1]
}

/** Демонстрационные контуры, если сервис НСПД недоступен из браузера. */
function demoCollection(query: string): Collection {
  const q = query.trim().toLowerCase()
  const matched = findings.filter((f) => !q || [f.cadastral, f.plot, f.className].some((v) => v.toLowerCase().includes(q)))
  const source = matched.length ? matched : findings
  return {
    type: 'FeatureCollection',
    features: source.map((f) => {
      const [lon, lat] = parseCoords(f.coords)
      const d = 0.0006
      return {
        type: 'Feature' as const,
        geometry: { type: 'Polygon' as const, coordinates: [[[lon - d, lat - d], [lon + d, lat - d], [lon + d, lat + d], [lon - d, lat + d], [lon - d, lat - d]]] },
        properties: {
          cad_number: f.cadastral,
          address: f.plot,
          category_name: f.className,
          area: `${f.area} м²`,
          status: statusMeta[effectiveStatus(f)].label,
          utilization: f.code,
          demo: true,
        },
      }
    }),
  }
}

function featureTitle(feature: Feature, index: number): string {
  const p = feature.properties ?? {}
  return String(p.cad_number || p.cadastral_number || p.externalKey || p.label || p.address || p.category_name || p.categoryName || p.descr || `Объект ${index + 1}`)
}

function featureDetails(feature: Feature): [string, string][] {
  const p = feature.properties ?? {}
  const entries = PREFIX_KEYS(p)
  return entries.length
    ? entries
    : Object.entries(p).filter(([, v]) => ['string', 'number', 'boolean'].includes(typeof v)).slice(0, 8).map(([k, v]) => [TITLES[k] || k, String(v)] as [string, string])
}

function PREFIX_KEYS(p: Record<string, unknown>): [string, string][] {
  return PREFERRED
    .filter((key) => p[key] !== undefined && p[key] !== null && p[key] !== '')
    .map((key) => [TITLES[key] || key, String(p[key])] as [string, string])
    .slice(0, 12)
}

export default function Cadastre() {
  const toast = useToast()
  const mapEl = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const layerRef = useRef<L.GeoJSON | null>(null)
  const [query, setQuery] = useState('50:08:0010402:117')
  const [theme, setTheme] = useState('1')
  const [features, setFeatures] = useState<Feature[]>([])
  const [selected, setSelected] = useState<Feature | null>(null)
  const [status, setStatus] = useState('Введите кадастровый номер или адрес и нажмите «Найти».')
  const [loading, setLoading] = useState(false)
  const [demo, setDemo] = useState(false)
  const [tileError, setTileError] = useState(false)

  useEffect(() => {
    if (!mapEl.current || mapRef.current) return
    const map = L.map(mapEl.current, { preferCanvas: true }).setView([45.103, 41.6], 13)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    }).addTo(map)
    const parcels = L.tileLayer.wms(NSPD_WMS_URL, {
      layers: '36048',
      format: 'image/png',
      transparent: true,
      version: '1.3.0',
      attribution: '<a href="https://nspd.gov.ru/map" target="_blank" rel="noreferrer">НСПД</a>',
    }).addTo(map)
    parcels.on('tileerror', () => setTileError(true))
    mapRef.current = map
    window.setTimeout(() => map.invalidateSize(), 0)
    return () => {
      map.remove()
      mapRef.current = null
      layerRef.current = null
    }
  }, [])

  function styleFor(feature?: GeoJSON.Feature) {
    const isSelected = !!feature && !!selected && (feature === selected || feature?.properties?.cad_number === selected?.properties?.cad_number)
    return {
      color: isSelected ? '#e24b39' : '#1554c0',
      weight: isSelected ? 4 : 2,
      fillColor: isSelected ? '#ffb34f' : '#4285f4',
      fillOpacity: isSelected ? 0.32 : 0.18,
    }
  }

  function selectFeature(feature: Feature) {
    setSelected(feature)
    const layer = layerRef.current
    if (layer) layer.setStyle(styleFor)
    if (feature.geometry && mapRef.current) {
      const bounds = L.geoJSON(feature).getBounds()
      if (bounds.isValid()) mapRef.current.fitBounds(bounds, { maxZoom: 17, padding: [30, 30] })
    }
  }

  async function search(e: React.FormEvent) {
    e.preventDefault()
    const text = query.trim()
    if (!text) return
    setLoading(true)
    setStatus('Выполняем поиск в НСПД…')
    setDemo(false)
    let collection: Collection = demoCollection(text)
    try {
      const url = `${NSPD_SEARCH_URL}?${new URLSearchParams({ query: text, thematicSearchId: theme, CRS: 'EPSG:4326' })}`
      const response = await fetch(url, { headers: { Accept: 'application/json' }, credentials: 'omit' })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const payload = await response.json()
      if (!Array.isArray(payload?.data?.features)) throw new Error('Некорректный ответ НСПД')
      collection = {
        type: 'FeatureCollection',
        features: payload.data.features.filter((f: Feature) => f?.type === 'Feature' && f.properties),
      }
      setStatus(`Найдено объектов: ${collection.features.length}.`)
    } catch {
      setDemo(true)
      setStatus('НСПД недоступен — показаны демонстрационные границы по объектам задачи 1.')
      toast('Сервис НСПД недоступен, включён демо-слой', 'info')
    }

    const list = collection.features as Feature[]
    setFeatures(list)
    setSelected(null)
    const map = mapRef.current
    if (map) {
      if (layerRef.current) map.removeLayer(layerRef.current)
      const layer = L.geoJSON(collection, {
        style: styleFor,
        pointToLayer: (_feature, latlng) => L.circleMarker(latlng, { radius: 7, color: '#1554c0', fillColor: '#4285f4', fillOpacity: 0.8 }),
      }).addTo(map)
      layerRef.current = layer
      const bounds = layer.getBounds()
      if (bounds.isValid()) map.fitBounds(bounds, { maxZoom: 16, padding: [24, 24] })
    }
    if (list.length) selectFeature(list[0])
    else setStatus('По запросу ничего не найдено.')
    setLoading(false)
  }

  return (
    <div className="page">
      <PageHeader
        title="Кадастровая карта"
        subtitle="Поиск объектов недвижимости и земельных участков по данным НСПД с наложением находок задачи 1"
        actions={<SourceTag>НСПД · OpenStreetMap</SourceTag>}
      />

      <Card className="cadastre-card">
        <form className="cadastre-search" onSubmit={search}>
          <label className="cadastre-query-label" htmlFor="cad-query">Кадастровый номер или адрес</label>
          <div className="cadastre-search-row">
            <input id="cad-query" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Например, 50:08:0010402:117" />
            <select value={theme} onChange={(e) => setTheme(e.target.value)} aria-label="Тип кадастрового объекта">
              <option value="1">Объекты недвижимости</option>
              <option value="2">Кадастровое деление</option>
              <option value="4">Административные границы</option>
              <option value="5">Зоны и территории</option>
              <option value="7">Территориальные зоны</option>
            </select>
            <button className="btn btn--primary" type="submit" disabled={loading}><Search size={16} /> {loading ? 'Ищем…' : 'Найти'}</button>
          </div>
        </form>
        <div className="cadastre-status" role="status">
          {tileError && <span className="cadastre-warning">Слой НСПД временно недоступен. </span>}
          {status}
        </div>
        <div className="cadastre-layout">
          <div ref={mapEl} className="cadastre-map" role="application" aria-label="Кадастровая карта" />
          <aside className="cadastre-sidebar">
            <div className="cadastre-results-heading"><strong>Результаты</strong><span>{features.length}</span></div>
            <div className="cadastre-results">
              {features.length === 0 && <div className="empty-inline">Результаты поиска появятся здесь.</div>}
              {features.map((feature, index) => (
                <button key={`${featureTitle(feature, index)}-${index}`} className={`cadastre-result ${selected === feature ? 'selected' : ''}`} onClick={() => selectFeature(feature)}>
                  <strong>{featureTitle(feature, index)}</strong>
                  <span>{String(feature.properties?.category_name || 'Объект НСПД')}</span>
                </button>
              ))}
            </div>
            <div className="cadastre-object">
              {selected ? (
                <>
                  <div className="cadastre-object-title">{featureTitle(selected, features.indexOf(selected))}</div>
                  {demo && <Badge tone="warning">Демо-данные</Badge>}
                  {featureDetails(selected).map(([label, value], i) => (
                    <div className="cadastre-detail" key={i}><span>{label}</span><strong>{value}</strong></div>
                  ))}
                </>
              ) : <div className="empty-inline">Выберите объект, чтобы посмотреть сведения.</div>}
            </div>
          </aside>
        </div>
        <div className="cadastre-attribution-note">
          Кадастровые границы предоставляются ФГИС ЕЦП НСПД. Базовая подложка — OpenStreetMap. Доступность и актуальность данных контролируются их владельцами.
        </div>
      </Card>
      <PageFooter />
    </div>
  )
}

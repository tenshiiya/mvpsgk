import { ChevronDown, Layers, Trash2, Upload } from 'lucide-react'
import type { LayerInfo } from './layers.worker'

interface LayerPanelProps {
  layers: LayerInfo[]
  busy: boolean
  add: (file: File, name: string, crs: string) => Promise<boolean>
  remove: (layer: LayerInfo) => void
  focus: (layer: LayerInfo) => void
}

export function LayerPanel({ layers, busy, add, remove, focus }: LayerPanelProps) {
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const file = data.get('file')
    if (file instanceof File && await add(file, String(data.get('name')), String(data.get('crs')))) form.reset()
  }

  return (
    <details className="cadastre-section">
      <summary className="cadastre-results-heading">
        <Layers size={15} /><strong>Загрузить КПТ / GeoJSON</strong><span>{layers.length}</span><ChevronDown size={15} />
      </summary>
      <form className="cadastre-layer-form" onSubmit={submit}>
        <input name="name" maxLength={100} placeholder="Название слоя (необязательно)" aria-label="Название слоя" />
        <select name="crs" aria-label="Система координат КПТ">
          <option value="EPSG:4326">WGS 84 (EPSG:4326) · GeoJSON и КПТ</option>
          <option value="EPSG:32639">UTM 39N (EPSG:32639) · Самарская обл.</option>
          <option value="EPSG:32638">UTM 38N (EPSG:32638)</option>
          <option value="EPSG:32637">UTM 37N (EPSG:32637) · центр РФ</option>
        </select>
        <input name="file" type="file" accept=".xml,.geojson,.json" required aria-label="Файл КПТ или GeoJSON" />
        <button className="btn btn--primary btn--small" type="submit" disabled={busy}><Upload size={14} /> Загрузить слой</button>
      </form>
      {layers.map(layer => (
        <div className="cadastre-layer" key={layer.id}>
          <button type="button" className="cadastre-result" onClick={() => focus(layer)} title="Показать слой на карте">
            <strong>{layer.name}</strong>
            <span>{layer.count.toLocaleString('ru-RU')} уч. · {new Date(layer.createdAt).toLocaleDateString('ru-RU')}</span>
          </button>
          <button type="button" className="icon-btn" aria-label={`Удалить слой ${layer.name}`} disabled={busy} onClick={() => remove(layer)}><Trash2 size={15} /></button>
        </div>
      ))}
    </details>
  )
}

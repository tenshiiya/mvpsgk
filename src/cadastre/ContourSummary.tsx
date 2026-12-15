import { Download } from 'lucide-react'
import type { ContourResult } from './geometry'

function download(result: ContourResult) {
  const feature = {
    type: 'Feature', geometry: result.geometry,
    properties: {
      area_m2: result.area_m2, area_ha: result.area_ha, center_lat: result.center.lat, center_lon: result.center.lon,
      crs_for_area: result.crs, uncovered_m2: result.uncovered_m2,
      parcels: result.parcels.map(({ geometry: _, ...properties }) => properties),
    },
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([JSON.stringify(feature, null, 2)], { type: 'application/geo+json' }))
  link.download = 'aerokontrol-contour.geojson'
  link.click()
  URL.revokeObjectURL(link.href)
}

export function ContourSummary({ result }: { result: ContourResult }) {
  return (
    <section className="contour-result" aria-label="Результат расчёта">
      <div className="contour-summary">
        <div><span>Площадь контура</span><strong>{result.area_m2.toLocaleString('ru-RU')} м²</strong><span>{result.area_ha.toFixed(2)} га</span></div>
        <div><span>Центр (WGS 84)</span><strong>{result.center.lat.toFixed(6)}, {result.center.lon.toFixed(6)}</strong><span>Широта, долгота</span></div>
        <div><span>Система для расчёта</span><strong>{result.crs}</strong><span>Метрическая проекция</span></div>
        <div><span>Вне загруженных участков</span><strong>{result.uncovered_m2.toLocaleString('ru-RU')} м²</strong><span>По данным загруженных слоёв</span></div>
      </div>
      {result.parcels.length ? (
        <div className="table-scroll">
          <table className="data-table">
            <thead><tr><th>Участок</th><th>Категория земель</th><th>Вид использования</th><th>Площадь, м²</th><th>Доля контура</th></tr></thead>
            <tbody>
              {result.parcels.map((item, index) => (
                <tr key={index}>
                  <td><strong>{item.cadastral_number}</strong><div>{item.layer_name}</div></td>
                  <td>{item.category || '—'}</td><td>{item.vri || '—'}</td>
                  <td>{item.area_m2.toLocaleString('ru-RU')}</td><td>{item.share_percent.toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <span>Контур не пересекает участки загруженных слоёв.</span>}
      <button className="btn btn--ghost" onClick={() => download(result)}><Download size={15} /> Скачать контур (GeoJSON)</button>
    </section>
  )
}

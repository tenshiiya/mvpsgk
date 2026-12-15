import { useEffect, useRef, useState } from 'react'
import { wrap, type Remote } from 'comlink'
import { FileUp, Pencil, Search, Undo2, X } from 'lucide-react'
import { Card, PageFooter, PageHeader, SourceTag } from '../components'
import { useToast } from '../toast'
import { createCadastreMap, type MapObject, type Vertex } from '../cadastre/map'
import { places } from '../cadastre/samara'
import { demoMatches, Objects, searchNspd } from '../cadastre/Objects'
import { LayerPanel } from '../cadastre/LayerPanel'
import { ContourSummary } from '../cadastre/ContourSummary'
import type { LayerApi, LayerInfo } from '../cadastre/layers.worker'
import type { AreaGeometry, ContourResult } from '../cadastre/geometry'

const message = (error: unknown) => error instanceof Error ? error.message : 'Не удалось обработать данные.'

export default function Cadastre() {
  const toast = useToast()
  const mapEl = useRef<HTMLDivElement>(null)
  const mapRef = useRef<ReturnType<typeof createCadastreMap> | null>(null)
  const api = useRef<Remote<LayerApi> | null>(null)
  const request = useRef<AbortController>()
  const fileInput = useRef<HTMLInputElement>(null)
  const [layers, setLayers] = useState<LayerInfo[]>([])
  const [items, setItems] = useState<MapObject[]>([])
  const [selected, setSelected] = useState<MapObject>()
  const [enabled, setEnabled] = useState(true)
  const [numbers, setNumbers] = useState(true)
  const [hint, setHint] = useState('')
  const [status, setStatus] = useState('')
  const [limit, setLimit] = useState(false)
  const [searching, setSearching] = useState(false)
  const [busy, setBusy] = useState(false)
  const [vertices, setVertices] = useState<Vertex[] | null>(null)
  const [result, setResult] = useState<ContourResult | null>(null)

  function pick(matches: MapObject[]) {
    request.current?.abort()
    setSearching(false)
    setItems(matches)
    setSelected(matches[0])
    setStatus('')
  }

  useEffect(() => {
    const view = createCadastreMap(mapEl.current!, {
      pick, vertex: point => setVertices(prev => prev && [...prev, point]),
      hint: setHint, warn: text => toast(text, 'info'),
    })
    mapRef.current = view
    const worker = new Worker(new URL('../cadastre/layers.worker.ts', import.meta.url), { type: 'module' })
    const client = wrap<LayerApi>(worker)
    api.current = client
    client.list().then(saved => {
      if (client === api.current) setLayers(saved)
    }).catch(() => toast('Не удалось открыть локальные кадастровые слои.', 'error'))
    return () => {
      request.current?.abort()
      worker.terminate()
      api.current = null
      view.destroy()
      mapRef.current = null
    }
  }, [toast])

  useEffect(() => {
    const view = mapRef.current!
    if (enabled) view.samara.addTo(view.map)
    else view.samara.remove()
    view.samara.showNumbers(numbers)
  }, [enabled, numbers])

  useEffect(() => { mapRef.current?.highlight(items, selected) }, [items, selected])
  useEffect(() => { mapRef.current?.sketch(vertices) }, [vertices])

  useEffect(() => {
    const view = mapRef.current!
    const client = api.current!
    let timer: number
    let version = 0
    function refresh() {
      const token = ++version
      window.clearTimeout(timer)
      if (!layers.length || view.map.getZoom() < 12) {
        view.showParcels([])
        setLimit(false)
        return
      }
      timer = window.setTimeout(async () => {
        const b = view.map.getBounds()
        try {
          const response = await client.visible([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()])
          if (token !== version) return
          view.showParcels(response.items)
          setLimit(response.truncated)
        } catch (error) {
          if (token === version) setStatus(message(error))
        }
      }, 150)
    }
    view.map.on('moveend', refresh)
    refresh()
    return () => {
      version++
      window.clearTimeout(timer)
      view.map.off('moveend', refresh)
    }
  }, [layers])

  async function search(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const query = String(data.get('query')).trim()
    if (!query) return
    const view = mapRef.current!
    pick([])
    const controller = new AbortController()
    request.current = controller
    const { signal } = controller
    setSearching(true)
    try {
      let matches: MapObject[] = await api.current!.search(query)
      if (signal.aborted) return
      if (!matches.length && enabled) matches = view.samara.find(query)
      let text = matches.length ? `Найдено участков: ${matches.length}.` : ''
      if (!matches.length) {
        setStatus('Поиск в НСПД…')
        try {
          matches = await searchNspd(query, String(data.get('theme')), signal)
          text = matches.length ? `Найдено объектов НСПД: ${matches.length}.` : 'Объект не найден. Поиск ГИСОГД работает в пределах экрана.'
        } catch {
          matches = demoMatches(query)
          text = matches.length ? 'НСПД недоступен. Показаны демонстрационные данные проекта.' : 'В загруженных слоях и на видимой карте совпадений нет. НСПД недоступен.'
        }
      }
      if (signal.aborted) return
      setStatus(text)
      setItems(matches)
      setSelected(matches[0])
      if (matches.length) view.focus(matches[0])
    } catch (error) {
      if (!signal.aborted) setStatus(message(error))
    } finally {
      if (!signal.aborted) setSearching(false)
    }
  }

  function clearContour() {
    setVertices(null)
    setResult(null)
    mapRef.current?.showContour(null)
    setStatus('')
  }

  async function analyze(input: File | AreaGeometry, zoom = true) {
    const client = api.current!
    setBusy(true)
    setStatus('Расчёт площади и пересечений…')
    try {
      const next = await client.analyze(input)
      if (client !== api.current) return
      setVertices(null)
      setResult(next)
      mapRef.current?.showContour(next, zoom)
      setStatus(`Площадь контура: ${next.area_m2.toLocaleString('ru-RU')} м². Пересечений: ${next.parcels.length}.`)
    } catch (error) {
      if (!zoom) clearContour()
      setStatus(message(error))
    } finally {
      setBusy(false)
    }
  }

  async function changeLayers(change: (client: Remote<LayerApi>) => Promise<LayerInfo | void>) {
    const client = api.current!
    pick([])
    setBusy(true)
    try {
      const added = await change(client)
      const updated = await client.list()
      if (api.current !== client) return false
      setLayers(updated)
      if (added) mapRef.current?.fitLayer(added.bounds)
      toast(added ? `Слой «${added.name}» загружен. Участков: ${added.count}.` : 'Слой удалён.')
      if (result) await analyze(result.geometry, false)
      return true
    } catch (error) {
      setStatus(message(error))
      return false
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page">
      <PageHeader title="Кадастровая карта" subtitle="Участки Самарской области. Для расчёта пересечений загрузите КПТ или GeoJSON."
        actions={<SourceTag>ГИСОГД Самарской области</SourceTag>} />
      <Card className="cadastre-card">
        <div className="cadastre-toolbar">
          <form className="cadastre-search" onSubmit={search}>
            <input name="query" type="search" required minLength={3} maxLength={100} aria-label="Кадастровый номер или адрес" placeholder="Кадастровый номер или адрес" />
            <select name="theme" aria-label="Тип объекта НСПД" title="Тип объекта для поиска в НСПД">
              <option value="1">Недвижимость</option><option value="2">Кадастровое деление</option>
              <option value="4">Административные границы</option><option value="5">Зоны и территории</option><option value="7">Территориальные зоны</option>
            </select>
            <button className="btn btn--primary" type="submit" disabled={searching}><Search size={15} />{searching ? 'Ищем…' : 'Найти'}</button>
          </form>
          <div className="cadastre-actions">
            {vertices ? <>
              <button className="btn btn--primary" disabled={busy || vertices.length < 3} onClick={() => analyze({ type: 'Polygon', coordinates: [[...vertices, vertices[0]]] })}>Завершить</button>
              <button className="btn btn--ghost" disabled={busy || !vertices.length} onClick={() => setVertices(vertices.slice(0, -1))} aria-label="Убрать последнюю точку"><Undo2 size={15} /></button>
            </> : <button className="btn btn--ghost" disabled={busy} onClick={() => { clearContour(); setVertices([]) }}><Pencil size={15} />Нарисовать контур</button>}
            <input hidden type="file" ref={fileInput} accept=".geojson,.json" aria-label="Файл контура" onChange={e => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) void analyze(file)
            }} />
            <button className="btn btn--ghost" disabled={busy} onClick={() => fileInput.current?.click()}><FileUp size={15} />Контур из GeoJSON</button>
            {(vertices || result) && <button className="btn btn--ghost" disabled={busy} onClick={clearContour}><X size={15} />Сбросить</button>}
          </div>
        </div>
        <div className="cadastre-online">
          <select aria-label="Перейти к населённому пункту" onChange={e => {
            const [, lat, lon, zoom = 17] = places[Number(e.target.value)]
            pick([])
            mapRef.current?.map.setView([lat, lon], zoom)
          }}>
            {places.map(([name], i) => <option key={name} value={i}>{name}</option>)}
          </select>
          <label><input type="checkbox" checked={enabled} onChange={e => {
            setEnabled(e.target.checked)
            if (selected && 'center' in selected) pick([])
          }} />Участки ГИСОГД</label>
          <label><input type="checkbox" checked={numbers} disabled={!enabled} onChange={e => setNumbers(e.target.checked)} />Кадастровые номера</label>
          {hint && <span role="status">{hint}</span>}
        </div>
        <div className="cadastre-status" role="status">
          {status && <span>{status}</span>}
          {vertices && <span>Отметьте минимум 3 точки на карте и нажмите «Завершить». Отмечено: {vertices.length}.</span>}
          {limit && <span>Показаны первые 2 000 участков. Приблизьте карту.</span>}
        </div>
        <div className="cadastre-layout">
          <div ref={mapEl} className="cadastre-map" role="application" aria-label="Кадастровая карта" />
          <aside className="cadastre-sidebar">
            <Objects items={items} selected={selected} choose={item => { setSelected(item); mapRef.current?.focus(item) }} />
            <LayerPanel layers={layers} busy={busy} focus={layer => mapRef.current?.fitLayer(layer.bounds)}
              add={(file, name, crs) => changeLayers(client => client.add(file, name, crs))}
              remove={layer => {
                if (window.confirm(`Удалить слой «${layer.name}» вместе с участками?`)) void changeLayers(client => client.remove(layer.id))
              }} />
          </aside>
        </div>
        {result && <ContourSummary result={result} />}
        <div className="cadastre-attribution-note">ГИСОГД показывает участки в пределах экрана. Пересечения рассчитываются в UTM по загруженным файлам. Слои сохраняются в этом браузере.</div>
      </Card>
      <PageFooter />
    </div>
  )
}

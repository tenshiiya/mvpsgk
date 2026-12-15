import L from 'leaflet'
import { SamaraLayer, places, type OnlineParcel } from './samara'
import type { Bounds, ContourResult, Parcel } from './geometry'

export type Feature = GeoJSON.Feature<GeoJSON.Geometry, Record<string, unknown>>
export type MapObject = Feature | OnlineParcel
export type Vertex = [lon: number, lat: number]

interface Way {
  geometry?: { lon: number; lat: number }[]
  tags: { building?: string; landuse?: string; name?: string }
}

function osmContext(map: L.Map, warn: (text: string) => void) {
  const layer = L.layerGroup()
  let timer: number
  let controller: AbortController | undefined
  let cache: { bounds: L.LatLngBounds; expires: number } | undefined

  async function load(bounds: L.LatLngBounds) {
    const box = [bounds.getSouth(), bounds.getWest(), bounds.getNorth(), bounds.getEast()].join(',')
    const data = `[out:json][timeout:25];(way["landuse"](${box});way["building"](${box}););out geom 3000;`
    controller = new AbortController()
    const { signal } = controller
    try {
      const response = await fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST', body: new URLSearchParams({ data }), signal,
      })
      if (!response.ok) throw new Error()
      const { elements }: { elements: Way[] } = await response.json()
      if (signal.aborted) return
      layer.clearLayers()
      for (const { geometry, tags } of elements) {
        if (!geometry || geometry.length < 4) continue
        const label = document.createElement('span')
        label.textContent = (tags.building ? 'Здание' : `Землепользование · ${tags.landuse}`) + (tags.name ? ` · ${tags.name}` : '')
        const style = tags.building
          ? { color: '#8a5a00', fillColor: '#f5a623', fillOpacity: 0.3 }
          : { color: '#2e7d32', dashArray: '4 3', fillColor: '#66bb6a', fillOpacity: 0.12 }
        L.polygon(geometry.map(p => [p.lat, p.lon]), { ...style, weight: 1 }).bindTooltip(label).addTo(layer)
      }
      cache = { bounds, expires: Date.now() + 300000 }
    } catch {
      if (!signal.aborted) warn('Справочный слой OSM временно недоступен.')
    }
  }

  function cancel() {
    window.clearTimeout(timer)
    controller?.abort()
  }
  function schedule() {
    cancel()
    if (!map.hasLayer(layer)) return
    if (map.getZoom() < 15) {
      cache = undefined
      layer.clearLayers()
      return
    }
    const bounds = map.getBounds()
    if (cache && cache.expires > Date.now() && cache.bounds.contains(bounds)) return
    timer = window.setTimeout(() => load(bounds.pad(0.1)), 350)
  }
  layer.on('add', schedule).on('remove', cancel)
  map.on('moveend', schedule).on('unload', cancel)
  return layer
}

interface Events {
  pick: (items: MapObject[]) => void
  vertex: (point: Vertex) => void
  hint: (text: string) => void
  warn: (text: string) => void
}

export function createCadastreMap(element: HTMLDivElement, events: Events) {
  const [, lat, lon] = places[0]
  const map = L.map(element, { preferCanvas: true }).setView([lat, lon], 17)
  const osm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
  }).addTo(map)
  const satellite = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 19, attribution: 'Esri World Imagery',
  })
  const nspd = L.tileLayer.wms('https://nspd.gov.ru/api/aeggis/v3/36048/wms', {
    layers: '36048', format: 'image/png', transparent: true, version: '1.3.0', maxZoom: 19,
    attribution: '<a href="https://nspd.gov.ru/map" target="_blank" rel="noreferrer">НСПД</a>',
  })
  nspd.on('add', () => nspd.once('tileerror', () => events.warn('Слой НСПД временно недоступен.')))
  const context = osmContext(map, events.warn)
  context.on('add', () => {
    if (map.getZoom() < 15) events.warn('Приблизьте карту до масштаба улиц, чтобы увидеть здания OSM.')
  })
  L.control.layers({ 'Схема OSM': osm, 'Спутник': satellite }, {
    'Участки НСПД (онлайн)': nspd, 'OSM · землепользование и здания': context,
  }, { autoZIndex: false }).addTo(map)
  const samara = new SamaraLayer(satellite, events.hint).addTo(map)
  const observer = new ResizeObserver(() => map.invalidateSize())
  observer.observe(element)

  let drawing = false
  const draft = L.layerGroup().addTo(map)
  const contour = L.layerGroup().addTo(map)
  const selection = L.layerGroup().addTo(map)
  const style = { color: '#1554c0', weight: 1.5, fillColor: '#4285f4', fillOpacity: 0.15 }
  const selectedStyle = { color: '#e24b39', weight: 3, fillColor: '#ffb34f', fillOpacity: 0.32 }

  function onEachFeature(feature: Feature, layer: L.Layer) {
    layer.on('click', event => {
      if (drawing) return
      L.DomEvent.stopPropagation(event)
      events.pick([feature])
    })
  }
  const parcels = L.geoJSON<Record<string, unknown>>(undefined, { style, onEachFeature }).addTo(map)
  map.on('click', event => {
    if (drawing) events.vertex([event.latlng.lng, event.latlng.lat])
    else events.pick(samara.find(event.latlng))
  })

  function fit(bounds: L.LatLngBounds, maxZoom = 17) {
    if (bounds.isValid()) map.fitBounds(bounds, { maxZoom, padding: [30, 30] })
  }

  return {
    map, samara,
    destroy() {
      observer.disconnect()
      map.remove()
    },
    fitLayer([west, south, east, north]: Bounds) {
      fit(L.latLngBounds([south, west], [north, east]), 16)
    },
    focus(item: MapObject) {
      if ('center' in item) map.panTo(item.center)
      else if (item.geometry) fit(L.geoJSON(item).getBounds())
    },
    showParcels(items: Parcel[]) {
      const collection: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: items }
      parcels.clearLayers().addData(collection)
      parcels.bringToBack()
    },
    highlight(items: MapObject[], selected?: MapObject) {
      selection.clearLayers()
      samara.select(selected && 'center' in selected ? selected.properties.cadastral_number : null)
      for (const item of items) {
        if ('center' in item || !item.geometry) continue
        L.geoJSON(item, {
          style: item === selected ? selectedStyle : style, onEachFeature,
          pointToLayer: (_, point) => L.circleMarker(point, { radius: 7 }),
        }).addTo(selection)
      }
    },
    sketch(vertices: Vertex[] | null) {
      drawing = !!vertices
      element.classList.toggle('is-drawing', drawing)
      draft.clearLayers()
      if (!vertices) {
        map.doubleClickZoom.enable()
        return
      }
      map.doubleClickZoom.disable()
      const points: L.LatLngTuple[] = vertices.map(([x, y]) => [y, x])
      L.polygon(points, { color: '#d97706', weight: 3, fillOpacity: 0.15, interactive: false }).addTo(draft)
      for (const point of points) {
        L.circleMarker(point, { radius: 4, color: '#d97706', fillColor: 'white', fillOpacity: 1, interactive: false }).addTo(draft)
      }
    },
    showContour(result: ContourResult | null, zoom = false) {
      contour.clearLayers()
      if (!result) return
      const outline = L.geoJSON(result.geometry, {
        interactive: false, style: { color: '#d97706', weight: 3, fillColor: '#fbbf24', fillOpacity: 0.2, dashArray: '6 4' },
      }).addTo(contour)
      L.geoJSON(result.parcels.map(p => p.geometry), {
        interactive: false, style: { color: '#b3261e', weight: 1, fillColor: '#e24b39', fillOpacity: 0.45 },
      }).addTo(contour)
      if (zoom) fit(outline.getBounds(), 18)
    },
  }
}

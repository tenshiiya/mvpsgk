import { expose } from 'comlink'
import { createStore, del, set, values } from 'idb-keyval'
import { intersectContour, intersects, parseCadastreFile, parseContour, type AreaGeometry, type Bounds, type Parcel } from './geometry'

export interface LayerInfo {
  id: string
  name: string
  createdAt: number
  count: number
  bounds: Bounds
}

type Layer = { info: LayerInfo; parcels: Parcel[] }

// Геометрия хранится и обрабатывается в рабочем потоке. На карту передаём только видимые участки.
const store = createStore('aerokontrol-cadastre', 'layers')
const layers = new Map<string, Layer>()
const ready = values<Layer>(store).then(saved => {
  for (const layer of saved) layers.set(layer.info.id, layer)
})

function* parcels(bounds?: Bounds) {
  for (const layer of layers.values()) {
    if (bounds && !intersects(layer.info.bounds, bounds)) continue
    for (const parcel of layer.parcels) {
      if (!bounds || intersects(parcel.bbox, bounds)) yield parcel
    }
  }
}

const api = {
  async list() {
    await ready
    return [...layers.values()].map(layer => layer.info).sort((a, b) => b.createdAt - a.createdAt)
  },
  async add(file: File, title: string, crs: string) {
    await ready
    const name = title.trim() || file.name
    const items = parseCadastreFile(file.name, await file.text(), crs, name)
    const bounds = items.reduce<Bounds>(([w, s, e, n], { bbox }) => [
      Math.min(w, bbox[0]), Math.min(s, bbox[1]), Math.max(e, bbox[2]), Math.max(n, bbox[3]),
    ], [...items[0].bbox])
    const info = { id: crypto.randomUUID(), name, createdAt: Date.now(), count: items.length, bounds }
    const layer = { info, parcels: items }
    await set(info.id, layer, store)
    layers.set(info.id, layer)
    return info
  },
  async remove(id: string) {
    await ready
    await del(id, store)
    layers.delete(id)
  },
  async visible(bounds: Bounds) {
    await ready
    const items: Parcel[] = []
    for (const parcel of parcels(bounds)) {
      if (items.length === 2000) return { items, truncated: true }
      items.push(parcel)
    }
    return { items, truncated: false }
  },
  async search(query: string) {
    await ready
    const matches: Parcel[] = []
    const needle = query.toLowerCase()
    for (const parcel of parcels()) {
      const p = parcel.properties
      if (p.cadastral_number.toLowerCase().includes(needle) || p.address.toLowerCase().includes(needle)) matches.push(parcel)
      if (matches.length === 100) break
    }
    return matches
  },
  async analyze(input: AreaGeometry | File) {
    await ready
    const geometry = input instanceof File ? parseContour(await input.text()) : input
    return intersectContour(geometry, parcels())
  },
}

export type LayerApi = typeof api
expose(api)

import L from 'leaflet'
import { VectorTile } from '@mapbox/vector-tile'
import { PbfReader } from 'pbf'

export const places: [string, number, number, number?][] = [
  ['Самара', 53.195, 50.111], ['Вся область', 53.23, 50.7, 7],
  ['Тольятти', 53.51, 49.416], ['Сызрань', 53.155, 48.472],
  ['Кинель', 53.223, 50.65], ['Похвистнево', 53.651, 52.126],
  ['Кошки', 54.202, 50.467], ['Большая Глушица', 52.387, 50.474],
]

const SOURCE = 'https://isogd-app.samregion.ru/ws/mapserver/api/ogc/collections/LandPlot/tiles'
const REGION = L.latLngBounds([51.77, 47.93], [54.68, 53.58])
const SIZE = 256
const MAX_NATIVE_ZOOM = 17

// ГИСОГД обрезает полигоны по краям тайлов. Эти фрагменты нужны только для отрисовки и выбора.
function decodeParcels(buffer: ArrayBuffer) {
  const layer = new VectorTile(new PbfReader(buffer)).layers.LandPlot
  const parcels = []
  for (let i = 0; i < (layer?.length ?? 0); i++) {
    const feature = layer.feature(i)
    const data = feature.properties
    if (feature.type !== 3 || data.Status === '13D.2' || !data.CadastralNum) continue
    const path = new Path2D()
    const scale = SIZE / layer.extent
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity
    for (const ring of feature.loadGeometry()) {
      for (const [index, point] of ring.entries()) {
        const x = point.x * scale, y = point.y * scale
        if (index === 0) path.moveTo(x, y)
        else path.lineTo(x, y)
        left = Math.min(left, x)
        right = Math.max(right, x)
        top = Math.min(top, y)
        bottom = Math.max(bottom, y)
      }
      path.closePath()
    }
    parcels.push({ path, left, top, right, bottom, data, number: String(data.CadastralNum) })
  }
  return parcels
}

interface Tile {
  canvas: HTMLCanvasElement
  coords: L.Coords
  origin: L.Point
  bounds: L.LatLngBounds
  controller: AbortController
  parcels: ReturnType<typeof decodeParcels>
  failed?: boolean
}

export interface OnlineParcel {
  center: L.LatLng
  properties: {
    cadastral_number: string
    declared_area: number
    address: string
    vri: string
    updated: string
    layer_name: string
  }
}

export class SamaraLayer extends L.GridLayer {
  private tiles = new Map<HTMLElement, Tile>()
  private hit = document.createElement('canvas').getContext('2d')!
  private selected: string | null = null
  private numbers = true

  constructor(private satellite: L.TileLayer, private hint: (text: string) => void) {
    super({
      bounds: REGION, noWrap: true, minZoom: 14, maxNativeZoom: MAX_NATIVE_ZOOM, zIndex: 5,
      maxZoom: 19, keepBuffer: 1, updateWhenIdle: true, updateWhenZooming: false,
      attribution: '<a href="https://gisogd.samregion.ru/ws/map/" target="_blank" rel="noopener">ГИСОГД Самарской области</a>',
    })
    this.on('tileunload', ({ tile }) => {
      this.tiles.get(tile)?.controller.abort()
      this.tiles.delete(tile)
    })
    this.on('add', () => {
      this._map.on('baselayerchange', this.repaint, this).on('moveend', this.updateHint, this)
      this.updateHint()
    })
    this.on('remove', () => {
      this._map.off('baselayerchange', this.repaint, this).off('moveend', this.updateHint, this)
      this.selected = null
      this.hint('')
    })
  }

  protected createTile(coords: L.Coords, done: L.DoneCallback) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = SIZE * Math.min(2, Math.ceil(window.devicePixelRatio))
    const origin = coords.multiplyBy(SIZE)
    const bounds = L.latLngBounds(this._map.unproject(origin, coords.z), this._map.unproject(origin.add([SIZE, SIZE]), coords.z))
    const tile: Tile = { canvas, coords, origin, bounds, controller: new AbortController(), parcels: [] }
    this.tiles.set(canvas, tile)
    const signal = AbortSignal.any([tile.controller.signal, AbortSignal.timeout(15000)])
    fetch(`${SOURCE}/${coords.z}/${coords.y}/${coords.x}`, { signal, referrerPolicy: 'no-referrer' })
      .then(async response => {
        if (!response.ok) throw new Error(`ГИСОГД ${response.status}`)
        const buffer = await response.arrayBuffer()
        if (tile.controller.signal.aborted) return
        tile.parcels = decodeParcels(buffer)
        this.paint(tile)
        done(undefined, canvas)
      }).catch(error => {
        if (tile.controller.signal.aborted) return
        tile.failed = true
        done(error, canvas)
        this.updateHint()
      })
    return canvas
  }

  private paint({ canvas, parcels, coords }: Tile) {
    const ctx = canvas.getContext('2d')!
    const scale = canvas.width / SIZE
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    ctx.clearRect(0, 0, SIZE, SIZE)
    const aerial = this._map.hasLayer(this.satellite)
    for (const { path, number } of parcels) {
      const active = this.selected === number
      ctx.strokeStyle = active ? '#0066dd' : aerial ? '#ffdc76' : '#be3626'
      ctx.lineWidth = active ? 2.5 : 1.1
      ctx.fillStyle = active ? '#1675ff52' : aerial ? '#ffde6610' : '#e25b361a'
      ctx.fill(path, 'evenodd')
      ctx.stroke(path)
    }
    if (!this.numbers || coords.z < 16) return
    ctx.font = '11px Arial'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.strokeStyle = '#fffffff5'
    ctx.lineWidth = 3
    ctx.fillStyle = '#172236'
    const labels: { x: number; y: number; half: number }[] = []
    for (const { path, number, left, top, right, bottom } of parcels) {
      const half = ctx.measureText(number).width / 2 + 2
      const x = Math.max(half, Math.min(SIZE - half, (left + right) / 2))
      const y = Math.max(8, Math.min(SIZE - 8, (top + bottom) / 2))
      if (!this.hit.isPointInPath(path, x, y, 'evenodd')) continue
      if (labels.some(p => Math.abs(p.y - y) < 15 && Math.abs(p.x - x) < p.half + half)) continue
      labels.push({ x, y, half })
      ctx.strokeText(number, x, y)
      ctx.fillText(number, x, y)
    }
  }

  private repaint() {
    this.tiles.forEach(tile => this.paint(tile))
  }

  private visibleTiles() {
    if (!this._map) return []
    const zoom = Math.min(MAX_NATIVE_ZOOM, this._map.getZoom())
    const bounds = this._map.getBounds()
    return [...this.tiles.values()].filter(tile => tile.coords.z === zoom && bounds.intersects(tile.bounds))
  }

  private updateHint() {
    if (!this._map) return
    if (!REGION.intersects(this._map.getBounds())) this.hint('Участки ГИСОГД доступны в Самарской области.')
    else if (this._map.getZoom() < 14) this.hint('Приблизьте карту до масштаба улиц, чтобы увидеть участки.')
    else if (this.visibleTiles().some(tile => tile.failed)) this.hint('Часть участков не загрузилась. Включите ГИСОГД заново для повтора.')
    else if (this.numbers && this._map.getZoom() < 16) this.hint('Приблизьте карту, чтобы увидеть номера.')
    else this.hint('')
  }

  showNumbers(value: boolean) {
    this.numbers = value
    this.repaint()
    this.updateHint()
  }

  select(number: string | null) {
    if (number === this.selected) return
    this.selected = number
    this.repaint()
  }

  find(query: L.LatLng | string) {
    const matches = new Map<string, OnlineParcel>()
    for (const { coords, origin, bounds, parcels } of this.visibleTiles()) {
      if (typeof query !== 'string' && !bounds.contains(query)) continue
      const point = typeof query === 'string' ? null : this._map.project(query, coords.z).subtract(origin)
      for (const { data, number, path, left, top, right, bottom } of parcels) {
        if (point ? !this.hit.isPointInPath(path, point.x, point.y, 'evenodd') : number !== query) continue
        const parcelBounds = L.latLngBounds(this._map.unproject(origin.add([left, top]), coords.z), this._map.unproject(origin.add([right, bottom]), coords.z))
        if (!this._map.getBounds().intersects(parcelBounds)) continue
        matches.set(number, { center: parcelBounds.getCenter(), properties: {
          cadastral_number: number, declared_area: Number(data.Area) || 0, address: String(data.Location || ''),
          vri: String(data.PermittedUseType || ''), updated: String(data.UpdateDate || '').slice(0, 10).split('-').reverse().join('.'),
          layer_name: 'ГИСОГД Самарской области',
        } })
      }
    }
    return [...matches.values()].sort((a, b) => a.properties.declared_area - b.properties.declared_area)
  }
}

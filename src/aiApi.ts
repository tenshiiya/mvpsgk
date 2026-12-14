/**
 * Клиент локального сервера нейросети YOLOv8s-seg (Flask, порт 5000).
 * Сервер запускается из проекта «ГеоСтраж» файлом start_ai.bat.
 */

const host = typeof window !== 'undefined' ? window.location.hostname : '127.0.0.1'
export const AI_BASE = host === 'localhost' || host === '127.0.0.1'
  ? 'http://127.0.0.1:5000'
  : `http://${host}:5000`

/** Прямоугольник участка для перевода пиксельных координат в гео (GeoJSON-кольцо). */
export const DEFAULT_PLOT: number[][] = [
  [37.60, 55.74],
  [37.64, 55.74],
  [37.64, 55.77],
  [37.60, 55.77],
  [37.60, 55.74],
]

export interface AiDetection {
  id: string
  type: string
  severity: 'high' | 'medium' | 'low'
  confidence: number
  area_m2: number
  centroid: { lat: number; lng: number }
  bbox: number[]
  recommendation: string
}

export interface AiResponse {
  request_id: string
  status: string
  model: string
  method: string
  processing_ms: number
  image_size: number[]
  captured_at: string | null
  annotated_image: string | null
  detections: AiDetection[]
  summary: {
    count: number
    total_area_m2: number
    avg_confidence: number
    is_mock: boolean
  }
}

export interface AiServerInfo {
  ok: boolean
  model?: string
  weights?: string
  classes?: string[]
  error?: string
}

export async function checkAiServer(): Promise<AiServerInfo> {
  try {
    const response = await fetch(`${AI_BASE}/health`, { signal: AbortSignal.timeout(2500) })
    if (!response.ok) return { ok: false, error: `HTTP ${response.status}` }
    const data = await response.json() as AiServerInfo
    return { ...data, ok: true }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Сервер недоступен' }
  }
}

export async function runDetection(
  blob: Blob,
  fileName: string,
  sensitivity: number,
  plot: number[][] = DEFAULT_PLOT,
  signal?: AbortSignal,
): Promise<AiResponse> {
  const form = new FormData()
  form.append('after', blob, fileName)
  form.append('plot', JSON.stringify({ type: 'Polygon', coordinates: [plot] }))
  form.append('sensitivity', String(Math.max(1, Math.min(100, Math.round(sensitivity)))))
  form.append('request_id', `req_${Date.now()}`)

  const response = await fetch(`${AI_BASE}/api/v1/detect`, {
    method: 'POST',
    body: form,
    signal,
  })

  if (!response.ok) {
    let message = `HTTP ${response.status}`
    try {
      const body = await response.json() as { message?: string }
      if (body.message) message = body.message
    } catch { /* оставляем код ответа */ }
    throw new Error(message)
  }

  const result = await response.json() as AiResponse
  if (result.status && result.status !== 'ok') {
    throw new Error(result.summary ? 'Ошибка инференса' : 'Некорректный ответ сервера')
  }
  return result
}

/** Порог уверенности UI (0.05–0.9) → чувствительность модели (1–100). */
export function confidenceToSensitivity(confidence: number): number {
  return Math.max(1, Math.min(100, Math.round(50 + (0.45 - confidence) / 0.004)))
}

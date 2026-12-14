/**
 * Локальное хранилище загруженных снимков и видео БПЛА.
 * Файлы лежат в IndexedDB браузера — без сервера и без отправки данных третьим лицам.
 */

export type MediaKind = 'photo' | 'video'

export interface MediaRecord {
  id: string
  name: string
  kind: MediaKind
  mime: string
  size: number
  blob: Blob
  addedAt: string
  flightDate: string
  altitude: string
  gsd: string
  sensor: string
  plot: string
  note: string
}

const DB_NAME = 'aerokontrol-media'
const STORE_NAME = 'items'
const DB_VERSION = 1

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('Ошибка IndexedDB'))
  })
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME, { keyPath: 'id' })
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('Не удалось открыть локальное хранилище'))
    req.onblocked = () => reject(new Error('Хранилище заблокировано другой вкладкой'))
  })
}

export async function getAllMedia(): Promise<MediaRecord[]> {
  const db = await openDb()
  try {
    const tx = db.transaction(STORE_NAME, 'readonly')
    const items = await request(tx.objectStore(STORE_NAME).getAll() as IDBRequest<MediaRecord[]>)
    return items.sort((a, b) => b.addedAt.localeCompare(a.addedAt))
  } finally {
    db.close()
  }
}

export async function saveMedia(items: MediaRecord[]): Promise<void> {
  if (!items.length) return
  const db = await openDb()
  try {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    items.forEach((item) => store.put(item))
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error ?? new Error('Не удалось сохранить файлы'))
      tx.onabort = () => reject(tx.error ?? new Error('Сохранение отменено'))
    })
  } finally {
    db.close()
  }
}

export async function updateMedia(id: string, patch: Partial<MediaRecord>): Promise<void> {
  const db = await openDb()
  try {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    const current = await request(store.get(id) as IDBRequest<MediaRecord | undefined>)
    if (!current) return
    store.put({ ...current, ...patch, id })
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error ?? new Error('Не удалось обновить запись'))
      tx.onabort = () => reject(tx.error ?? new Error('Обновление отменено'))
    })
  } finally {
    db.close()
  }
}

export async function removeMedia(id: string): Promise<void> {
  const db = await openDb()
  try {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).delete(id)
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error ?? new Error('Не удалось удалить файл'))
      tx.onabort = () => reject(tx.error ?? new Error('Удаление отменено'))
    })
  } finally {
    db.close()
  }
}

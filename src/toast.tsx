import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react'

type ToastKind = 'success' | 'error' | 'info'
interface ToastItem { id: number; message: string; kind: ToastKind }

type Notify = (message: string, kind?: ToastKind) => void

const ToastContext = createContext<Notify>(() => {})

let nextId = 0

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])

  const dismiss = useCallback((id: number) => setItems((prev) => prev.filter((item) => item.id !== id)), [])

  const notify = useCallback<Notify>((message, kind = 'success') => {
    const id = ++nextId
    setItems((prev) => [...prev, { id, message, kind }])
    window.setTimeout(() => dismiss(id), 4800)
  }, [dismiss])

  return (
    <ToastContext.Provider value={notify}>
      {children}
      <div className="toast-region" aria-live="polite">
        {items.map((item) => (
          <div className={`toast toast--${item.kind}`} key={item.id} role="status">
            {item.kind === 'success' ? <CheckCircle2 size={16} /> : item.kind === 'error' ? <AlertCircle size={16} /> : <Info size={16} />}
            <span>{item.message}</span>
            <button className="toast-close" onClick={() => dismiss(item.id)} aria-label="Закрыть"><X size={14} /></button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export const useToast = () => useContext(ToastContext)

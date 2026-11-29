import { useEffect } from 'react'
import { Check, CircleAlert, Info, X } from 'lucide-react'
import { useShop } from '@/context/ShopContext'

export function ToastStack() {
  const { toasts, notify, dismissToast } = useShop()
  useEffect(() => {
    const onToast = event => notify(event.detail?.message || '', event.detail?.type || 'info')
    window.addEventListener('ptit:toast', onToast)
    return () => window.removeEventListener('ptit:toast', onToast)
  }, [notify])
  return <div className="toast-container" aria-live="polite" aria-atomic="false">
    {toasts.map(toast => <div key={toast.id} role="status" className={`toast ${toast.type}`}>
      {toast.type === 'error' ? <CircleAlert size={19} /> : toast.type === 'info' ? <Info size={19} /> : <Check size={19} />}
      <span>{toast.message}</span>{toast.action && <button className="toast-action" onClick={() => { toast.action.onClick?.(); dismissToast(toast.id) }}>{toast.action.label}</button>}<button aria-label="Đóng thông báo" onClick={() => dismissToast(toast.id)}><X size={16} /></button>
    </div>)}
  </div>
}

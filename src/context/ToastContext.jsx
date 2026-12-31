import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { uid } from '../utils/format';

const ToastContext = createContext(null);
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismissToast = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const notify = useCallback((message, opts = {}) => {
    const id = uid();
    setToasts((t) => [...t.slice(-3), {
      id, message,
      tone: opts.tone || 'success',
      actionLabel: opts.actionLabel,
      onAction: opts.onAction,
    }]);
    setTimeout(() => dismissToast(id), opts.duration || 7000);
    return id;
  }, [dismissToast]);

  const value = useMemo(() => ({ toasts, notify, dismissToast }), [toasts, notify, dismissToast]);
  return <ToastContext.Provider value={value}>{children}</ToastContext.Provider>;
}
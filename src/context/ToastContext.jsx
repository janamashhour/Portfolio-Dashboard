// src/context/ToastContext.jsx
// Small pop-up messages ("Project saved", "Could not delete ...").
// Use it anywhere with:  const toast = useToast();  toast.success('Saved');
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const remove = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), []);

  const push = useCallback(
    (type, text) => {
      const id = Date.now() + Math.random();
      setToasts((list) => [...list, { id, type, text }]);
      setTimeout(() => remove(id), type === 'error' ? 6000 : 3500);
    },
    [remove]
  );

  const api = useMemo(
    () => ({ success: (t) => push('success', t), error: (t) => push('error', t) }),
    [push]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type}`} role="status">
            {t.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            <span>{t.text}</span>
            <button className="toast-x" onClick={() => remove(t.id)} aria-label="Close message">
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

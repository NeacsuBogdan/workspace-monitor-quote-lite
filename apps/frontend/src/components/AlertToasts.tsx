import { useEffect, useRef } from "react";
import { useAlertStore } from "../store/alertStore";

const TOAST_TTL_MS = 3500;

function AlertToasts(): JSX.Element | null {
  const toasts = useAlertStore((state) => state.toasts);
  const dismissToast = useAlertStore((state) => state.dismissToast);
  const timersRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    const timers = timersRef.current;

    for (const toast of toasts) {
      if (timers.has(toast.id)) {
        continue;
      }

      const timer = window.setTimeout(() => {
        dismissToast(toast.id);
        timers.delete(toast.id);
      }, TOAST_TTL_MS);

      timers.set(toast.id, timer);
    }

    const toastIdSet = new Set(toasts.map((item) => item.id));
    for (const [id, timer] of timers.entries()) {
      if (!toastIdSet.has(id)) {
        window.clearTimeout(timer);
        timers.delete(id);
      }
    }
  }, [toasts, dismissToast]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timer of timers.values()) {
        window.clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  if (toasts.length === 0) {
    return null;
  }

  return (
    <aside className="alert-toasts" aria-live="polite" data-testid="alert-toasts">
      {toasts.map((toast) => (
        <div key={toast.id} className="alert-toast" data-testid="alert-toast">
          <p data-testid="alert-toast-message">{toast.message}</p>
          <button type="button" onClick={() => dismissToast(toast.id)} data-testid={`alert-toast-dismiss-${toast.id}`}>
            Dismiss
          </button>
        </div>
      ))}
    </aside>
  );
}

export default AlertToasts;

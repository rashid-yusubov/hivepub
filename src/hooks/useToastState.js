import { useCallback, useRef, useState } from "react";

/** Manages transient toast notifications with auto-dismissal timers. */
export function useToastState() {
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(0);

  const clearToast = useCallback(() => {
    window.clearTimeout(toastTimerRef.current);
    setToast(null);
  }, []);

  const showToast = useCallback((message, type = "info", icon = "info") => {
    window.clearTimeout(toastTimerRef.current);
    if (!message) {
      setToast(null);
      return;
    }
    setToast({ id: Date.now(), message, type, icon });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, type === "error" ? 5200 : 2600);
  }, []);

  return { toast, showToast, clearToast };
}

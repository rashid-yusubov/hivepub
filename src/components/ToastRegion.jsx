import { useEffect, useRef } from "react";
import { Check, Info, AlertCircle } from "lucide-react";
import { useApp } from "../context/AppContext";

export function ToastRegion() {
  const { toast } = useApp();
  const regionRef = useRef(null);

  useEffect(() => {
    const el = regionRef.current;
    if (!el) return;

    if (toast) {
      if (typeof el.showPopover === "function") {
        try {
          if (el.matches(":popover-open")) el.hidePopover();
          el.showPopover();
        } catch {
          // ignore
        }
      }
    } else if (typeof el.hidePopover === "function") {
      try {
        if (el.matches(":popover-open")) el.hidePopover();
      } catch {
        // ignore
      }
    }
  }, [toast]);

  const Icon = toast?.type === "success" ? Check : toast?.type === "error" ? AlertCircle : Info;

  return (
    <div ref={regionRef} id="toast-region" className="toast-region" popover="manual" aria-live="polite" aria-atomic="true">
      {toast ? (
        <div key={toast.id} className={`toast toast-${toast.type}`} role="status">
          <span className="toast-icon" aria-hidden="true">
            <Icon size={15} strokeWidth={2.3} />
          </span>
          <span className="toast-text">{toast.message}</span>
        </div>
      ) : null}
    </div>
  );
}

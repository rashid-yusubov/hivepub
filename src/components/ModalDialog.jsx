import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

export function ModalHeader({ title, subtitle, onClose, leftAction = null }) {
  return (
    <header className="modal-header">
      <div className="modal-header-left">
        {leftAction}
        <div className="modal-header-copy">
          <h2 className="modal-title">{title}</h2>
          {subtitle ? <p className="modal-subtitle">{subtitle}</p> : null}
        </div>
      </div>
      {onClose ? (
        <button className="icon-button modal-close" type="button" aria-label="Закрыть" onClick={onClose}>
          <X size={18} />
        </button>
      ) : null}
    </header>
  );
}

export function ModalDialog({ open, onClose, className = "", children }) {
  const ref = useRef(null);
  const [rendered, setRendered] = useState(open);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (open) {
      setClosing(false);
      setRendered(true);
      return undefined;
    }

    if (!rendered) return undefined;
    setClosing(true);
    const id = window.setTimeout(() => {
      const dialog = ref.current;
      if (dialog?.open) {
        dialog.close();
      }
      setRendered(false);
      setClosing(false);
    }, 170);
    return () => window.clearTimeout(id);
  }, [open, rendered]);

  useEffect(() => {
    if (!rendered || closing) return undefined;
    const dialog = ref.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
    return undefined;
  }, [rendered, closing]);

  if (!rendered) {
    return null;
  }

  return (
    <dialog
      ref={ref}
      className={`dialog ${closing ? "is-closing " : ""}${className}`.trim()}
      onCancel={(e) => {
        e.preventDefault();
        onClose?.();
      }}
      onClick={(e) => {
        if (e.target === ref.current) {
          onClose?.();
        }
      }}
    >
      {children}
    </dialog>
  );
}

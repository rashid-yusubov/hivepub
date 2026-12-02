import { useEffect, useRef } from "react";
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

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  if (!open) {
    return null;
  }

  return (
    <dialog
      ref={ref}
      className={`dialog ${className}`.trim()}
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

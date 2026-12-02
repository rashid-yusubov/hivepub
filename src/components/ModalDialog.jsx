import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "motion/react";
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

function ModalDialogContent({ onClose, className = "", children }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
    return () => {
      if (dialog?.open) {
        dialog.close();
      }
    };
  }, []);

  return (
    <motion.dialog
      ref={ref}
      className={`dialog ${className}`.trim()}
      initial={{ opacity: 0, y: 10, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 6, scale: 0.97 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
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
    </motion.dialog>
  );
}

export function ModalDialog({ open, onClose, className = "", children }) {
  return (
    <AnimatePresence>
      {open ? (
        <ModalDialogContent key="modal" onClose={onClose} className={className}>
          {children}
        </ModalDialogContent>
      ) : null}
    </AnimatePresence>
  );
}

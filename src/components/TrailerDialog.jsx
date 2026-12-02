import { ExternalLink } from "lucide-react";
import { ModalDialog, ModalHeader } from "./ModalDialog";

/** Shared modal dialog for playing a YouTube trailer with a direct fallback link. */
export function TrailerDialog({ open, trailer, title = "", onClose }) {
  const isOpen = Boolean(open && trailer?.key);

  return (
    <ModalDialog open={isOpen} onClose={onClose}>
      <div className="dialog-card modal-shell trailer-modal-shell">
        <ModalHeader title="Трейлер" subtitle={title} onClose={onClose} />
        <div className="trailer-modal-body">
          {isOpen ? (
            <>
              <div className="trailer-modal-frame">
                <iframe
                  src={`https://www.youtube.com/embed/${encodeURIComponent(trailer.key)}?autoplay=1&rel=0`}
                  title={trailer.name || title || "Трейлер"}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
              <div className="trailer-modal-footer">
                <a
                  className="movie-action-pill"
                  href={`https://www.youtube.com/watch?v=${encodeURIComponent(trailer.key)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span>Открыть на YouTube</span>
                  <ExternalLink size={14} aria-hidden="true" />
                </a>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </ModalDialog>
  );
}

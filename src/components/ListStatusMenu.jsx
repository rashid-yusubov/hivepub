import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Loader2, Plus } from "lucide-react";
import { useApp } from "../context/AppContext";
import { fetchTmdbMovieDetails } from "../lib/tmdb";
import { getTodayInputValue } from "../lib/utils";

const STATUS_META = {
  none: { label: "Не в списке", tone: "none" },
  planned: { label: "К просмотру", tone: "planned" },
  watched: { label: "Просмотрено", tone: "watched" }
};

export function ListStatusMenu({
  tmdbMovie = null,
  clubMovie = null,
  variant = "pill", // "pill" | "list" | "icon"
  onStatusSuccess,
  className = ""
}) {
  const {
    currentUser,
    isAdmin,
    tmdbSettings,
    setTmdbSettings,
    saveMovie,
    markMovieWatched,
    deleteMovie,
    setAuthOpen,
    showToast
  } = useApp();

  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0, width: 220, placeAbove: false });
  const [isMobile, setIsMobile] = useState(() => (typeof window !== "undefined" ? window.innerWidth <= 640 : false));

  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  const currentStatus = clubMovie
    ? (clubMovie.status === "planned" ? "planned" : "watched")
    : "none";

  const canDelete = Boolean(
    clubMovie && (isAdmin || (clubMovie.status === "planned" && currentUser && clubMovie.createdBy === currentUser.uid))
  );

  useEffect(() => {
    if (!open) return undefined;
    const handleResize = () => setIsMobile(window.innerWidth <= 640);
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [open]);

  useLayoutEffect(() => {
    if (!open || isMobile || !triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const menuWidth = 216;
    const estimatedHeight = 168;
    const spaceBelow = window.innerHeight - rect.bottom;
    const placeAbove = spaceBelow < estimatedHeight + 12 && rect.top > estimatedHeight + 12;

    let left = rect.right - menuWidth;
    if (left < 12) left = Math.max(12, rect.left);
    if (left + menuWidth > window.innerWidth - 12) {
      left = Math.max(12, window.innerWidth - menuWidth - 12);
    }

    setPos({
      top: placeAbove ? rect.top - 8 : rect.bottom + 8,
      left,
      width: menuWidth,
      placeAbove
    });
  }, [open, isMobile]);

  useEffect(() => {
    if (!open) return undefined;

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    const handlePointerDown = (e) => {
      if (menuRef.current?.contains(e.target) || triggerRef.current?.contains(e.target)) return;
      setOpen(false);
    };

    const handleScroll = () => {
      if (!isMobile) setOpen(false);
    };

    document.addEventListener("keydown", handleKeyDown, true);
    document.addEventListener("pointerdown", handlePointerDown, true);
    window.addEventListener("scroll", handleScroll, true);
    return () => {
      document.removeEventListener("keydown", handleKeyDown, true);
      document.removeEventListener("pointerdown", handlePointerDown, true);
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, [open, isMobile]);

  const handleToggle = (e) => {
    e.stopPropagation();
    if (!currentUser) {
      setAuthOpen(true);
      return;
    }
    if (busy) return;
    setOpen((prev) => !prev);
  };

  const applyStatus = async (targetStatus) => {
    setOpen(false);
    if (!currentUser) {
      setAuthOpen(true);
      return;
    }
    if (targetStatus === currentStatus || busy) return;

    if (targetStatus === "none") {
      if (!clubMovie || !canDelete) return;
      setBusy(true);
      try {
        await deleteMovie(clubMovie.id);
        onStatusSuccess?.("none", clubMovie.title);
      } finally {
        setBusy(false);
      }
      return;
    }

    if (targetStatus === "watched" && !isAdmin) return;

    setBusy(true);
    try {
      if (clubMovie) {
        if (targetStatus === "watched") {
          await markMovieWatched(clubMovie.id);
          onStatusSuccess?.("watched", clubMovie.title);
        } else {
          const ok = await saveMovie({
            mode: "edit",
            movieId: clubMovie.id,
            data: { ...clubMovie, status: "planned", watchedOn: "" }
          });
          if (ok) onStatusSuccess?.("planned", clubMovie.title);
        }
        return;
      }

      if (!tmdbMovie?.id) return;
      let details = tmdbMovie;
      if (!tmdbMovie.genre || !tmdbMovie.director) {
        const onProxy = (usedProxy) => setTmdbSettings((prev) => ({ ...prev, tmdbLastProxyUsed: usedProxy }));
        const fetched = await fetchTmdbMovieDetails(tmdbMovie.id, tmdbSettings, onProxy);
        if (!fetched) {
          showToast("Не удалось получить данные фильма.", "error", "movieAdd");
          return;
        }
        details = fetched;
      }

      const ok = await saveMovie({
        mode: "create",
        data: {
          tmdbId: details.tmdbId || String(tmdbMovie.id),
          title: details.title,
          originalTitle: details.originalTitle || "",
          year: details.year || "",
          runtime: details.runtime || "",
          director: details.director || "",
          genre: details.genre || "",
          notes: details.notes || "",
          poster: details.poster || "",
          status: targetStatus,
          watchedOn: targetStatus === "watched" ? getTodayInputValue() : ""
        }
      });
      if (ok) {
        onStatusSuccess?.(targetStatus, details.title || tmdbMovie.title);
      }
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Не удалось обновить статус.", "error", "movieAdd");
    } finally {
      setBusy(false);
    }
  };

  const statusInfo = STATUS_META[currentStatus];
  const portalTarget = triggerRef.current?.closest("dialog") || document.body;

  const options = [
    {
      id: "none",
      label: "Не в списке",
      tone: "none",
      disabled: currentStatus !== "none" && !canDelete
    },
    {
      id: "planned",
      label: "К просмотру",
      tone: "planned",
      disabled: currentStatus === "watched" && !isAdmin
    },
    ...(isAdmin || currentStatus === "watched"
      ? [{
          id: "watched",
          label: "Просмотрено",
          tone: "watched",
          disabled: !isAdmin
        }]
      : [])
  ];

  const triggerClass = variant === "icon"
    ? `search-poster-quick-add${currentStatus !== "none" ? ` is-status-${currentStatus}` : ""} ${className}`.trim()
    : variant === "list"
      ? `library-action-btn list-status-btn${currentStatus !== "none" ? ` is-status-${currentStatus}` : ""} ${className}`.trim()
      : `movie-action-pill list-status-trigger${currentStatus === "none" ? " movie-action-pill-primary" : ` is-status-${currentStatus}`} ${className}`.trim();

  const menuContent = (
    <div
      ref={menuRef}
      className={isMobile ? "list-status-sheet" : "list-status-popover"}
      role="menu"
      aria-label="Статус фильма"
      style={!isMobile ? {
        top: `${pos.top}px`,
        left: `${pos.left}px`,
        width: `${pos.width}px`,
        transform: pos.placeAbove ? "translateY(-100%)" : "none"
      } : undefined}
      onClick={(e) => e.stopPropagation()}
    >
      {isMobile ? <span className="list-status-handle" aria-hidden="true" /> : null}
      {options.map((opt, idx) => {
        const isActive = opt.id === currentStatus;
        return (
          <div key={opt.id}>
            {idx === 1 ? <div className="list-status-divider" role="separator" /> : null}
            <button
              type="button"
              role="menuitemradio"
              aria-checked={isActive}
              disabled={opt.disabled}
              className={`list-status-option${isActive ? " is-active" : ""}`}
              onClick={() => void applyStatus(opt.id)}
            >
              <span className={`list-status-dot tone-${opt.tone}`} aria-hidden="true" />
              <span className="list-status-option-label">{opt.label}</span>
              {isActive ? <Check size={16} className="list-status-check" aria-hidden="true" /> : null}
            </button>
          </div>
        );
      })}
    </div>
  );

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={triggerClass}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={currentStatus === "none" ? "В список" : `Статус: ${statusInfo.label}`}
        title={currentStatus === "none" ? "В список" : statusInfo.label}
        disabled={busy}
        onClick={handleToggle}
      >
        {busy ? (
          <Loader2 size={variant === "icon" ? 14 : 15} className="search-spin" aria-hidden="true" />
        ) : variant === "icon" ? (
          currentStatus === "none" ? (
            <Plus size={15} aria-hidden="true" />
          ) : (
            <span className={`list-status-dot tone-${statusInfo.tone}`} aria-hidden="true" />
          )
        ) : currentStatus === "none" ? (
          <>
            <Plus size={variant === "list" ? 14 : 16} aria-hidden="true" />
            <span>В список</span>
          </>
        ) : (
          <>
            <span className={`list-status-dot tone-${statusInfo.tone}`} aria-hidden="true" />
            <span>{statusInfo.label}</span>
            <ChevronDown size={13} aria-hidden="true" />
          </>
        )}
      </button>

      {open ? createPortal(
        isMobile ? (
          <div
            className="list-status-backdrop"
            role="presentation"
            onClick={(e) => {
              e.stopPropagation();
              setOpen(false);
            }}
          >
            {menuContent}
          </div>
        ) : menuContent,
        portalTarget
      ) : null}
    </>
  );
}

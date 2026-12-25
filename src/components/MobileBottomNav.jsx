import { useRef, useState } from "react";
import { Film, Home, Search, User } from "lucide-react";
import { useApp } from "../context/AppContext";
import { UserAvatar } from "./UserAvatar";

export function MobileBottomNav() {
  const {
    currentUser,
    activeTab,
    setActiveTab,
    selectedMovieId,
    selectedProfileId,
    selectedPersonId,
    selectedTmdbMovieId,
    searchPageOpen,
    commandSearchOpen,
    addMovieState,
    setCommandSearchOpen,
    setAddMovieState,
    openSearchPage,
    openProfilePage,
    setAuthOpen
  } = useApp();

  const navRef = useRef(null);
  const dragRef = useRef({ active: false, pointerId: null, startX: 0, moved: false, captured: false });
  const suppressClickRef = useRef(false);
  const [scrubState, setScrubState] = useState({ active: false, offsetPx: 0, hoverIndex: -1 });

  const onMainCanvas = !selectedMovieId && !selectedPersonId && !selectedTmdbMovieId && !selectedProfileId && !searchPageOpen && !addMovieState.open && !commandSearchOpen;
  const isHomeActive = onMainCanvas && activeTab === "home";
  const isSearchActive = !commandSearchOpen && Boolean(searchPageOpen);
  const isLibraryActive = onMainCanvas && (activeTab === "watched" || activeTab === "planned");
  const isProfileActive = !commandSearchOpen && Boolean(selectedProfileId);

  const routeActiveIndex = isHomeActive
    ? 0
    : isSearchActive
      ? 1
      : isLibraryActive
        ? 2
        : isProfileActive
          ? 3
          : -1;

  const displayedIndex = scrubState.active ? scrubState.hoverIndex : routeActiveIndex;

  const navigateTab = (tab) => {
    setCommandSearchOpen(false);
    setAddMovieState({ open: false, stage: "form" });
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const activateByIndex = (index) => {
    if (index === 0) {
      navigateTab("home");
    } else if (index === 1) {
      setCommandSearchOpen(false);
      setAddMovieState({ open: false, stage: "form" });
      openSearchPage();
    } else if (index === 2) {
      navigateTab(activeTab === "planned" ? "planned" : "watched");
    } else if (index === 3) {
      setCommandSearchOpen(false);
      setAddMovieState({ open: false, stage: "form" });
      if (!currentUser) {
        setAuthOpen(true);
      } else {
        openProfilePage();
      }
    }
  };

  const computeDragMetrics = (clientX) => {
    const el = navRef.current;
    if (!el) return { offsetPx: 0, hoverIndex: 0 };
    const rect = el.getBoundingClientRect();
    const pad = 5;
    const innerWidth = Math.max(1, rect.width - pad * 2);
    const pillWidth = innerWidth / 4;
    const relX = clientX - (rect.left + pad);
    const hoverIndex = Math.max(0, Math.min(3, Math.floor((relX / innerWidth) * 4)));
    const offsetPx = Math.max(0, Math.min(innerWidth - pillWidth, relX - pillWidth / 2));
    return { offsetPx, hoverIndex };
  };

  const handlePointerDown = (e) => {
    if (e.button && e.button !== 0) return;
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      moved: false,
      captured: false
    };
  };

  const handlePointerMove = (e) => {
    const drag = dragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    if (!drag.moved && Math.abs(e.clientX - drag.startX) > 8) {
      drag.moved = true;
      if (!drag.captured) {
        drag.captured = true;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      }
    }
    if (drag.moved) {
      const { offsetPx, hoverIndex } = computeDragMetrics(e.clientX);
      setScrubState({ active: true, offsetPx, hoverIndex });
    }
  };

  const finishPointer = (e, shouldActivate) => {
    const drag = dragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    const wasMoved = drag.moved;
    const wasCaptured = drag.captured;
    dragRef.current = { active: false, pointerId: null, startX: 0, moved: false, captured: false };
    if (wasCaptured) {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
    }
    setScrubState({ active: false, offsetPx: 0, hoverIndex: -1 });
    if (shouldActivate && wasMoved) {
      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 350);
      const { hoverIndex } = computeDragMetrics(e.clientX);
      window.setTimeout(() => {
        activateByIndex(hoverIndex);
      }, 0);
    }
  };

  const handleNavButtonClick = (index) => {
    if (suppressClickRef.current) return;
    activateByIndex(index);
  };

  const indicatorStyle = scrubState.active
    ? { transform: `translateX(${scrubState.offsetPx}px) scale(1.04)` }
    : { transform: `translateX(${Math.max(0, routeActiveIndex) * 100}%)` };

  return (
    <nav
      ref={navRef}
      className="mobile-bottom-nav"
      aria-label="Нижняя навигация"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => finishPointer(e, true)}
      onPointerCancel={(e) => finishPointer(e, false)}
    >
      <span
        className={`mobile-nav-indicator${scrubState.active ? " is-scrubbing" : ""}${displayedIndex < 0 ? " is-hidden" : ""}`}
        style={indicatorStyle}
        aria-hidden="true"
      />
      <button
        type="button"
        className={`mobile-nav-item${displayedIndex === 0 ? " is-active" : ""}`}
        aria-current={isHomeActive ? "page" : undefined}
        onClick={() => handleNavButtonClick(0)}
      >
        <Home size={20} strokeWidth={displayedIndex === 0 ? 2.3 : 1.9} aria-hidden="true" />
        <span>Главная</span>
      </button>

      <button
        type="button"
        className={`mobile-nav-item${displayedIndex === 1 ? " is-active" : ""}`}
        aria-current={isSearchActive ? "page" : undefined}
        onClick={() => handleNavButtonClick(1)}
      >
        <Search size={20} strokeWidth={displayedIndex === 1 ? 2.3 : 1.9} aria-hidden="true" />
        <span>Поиск</span>
      </button>

      <button
        type="button"
        className={`mobile-nav-item${displayedIndex === 2 ? " is-active" : ""}`}
        aria-current={isLibraryActive ? "page" : undefined}
        onClick={() => handleNavButtonClick(2)}
      >
        <Film size={20} strokeWidth={displayedIndex === 2 ? 2.3 : 1.9} aria-hidden="true" />
        <span>Библиотека</span>
      </button>

      <button
        type="button"
        className={`mobile-nav-item${displayedIndex === 3 ? " is-active" : ""}`}
        aria-current={isProfileActive ? "page" : undefined}
        onClick={() => handleNavButtonClick(3)}
      >
        {currentUser ? (
          <UserAvatar user={currentUser} size="xs" className="mobile-nav-avatar" />
        ) : (
          <User size={20} strokeWidth={displayedIndex === 3 ? 2.3 : 1.9} aria-hidden="true" />
        )}
        <span>Профиль</span>
      </button>
    </nav>
  );
}

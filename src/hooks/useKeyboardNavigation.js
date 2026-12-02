import { useEffect } from "react";
import { useApp } from "../context/AppContext";

export function isEditableTarget(target) {
  if (!target || !(target instanceof Element)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest("[contenteditable='true']"));
}

export function focusSidebar() {
  const active = document.querySelector("#app-sidebar .sidebar-item.is-active")
    || document.querySelector("#app-sidebar .sidebar-item")
    || document.querySelector("#app-sidebar .sidebar-search-trigger");
  active?.focus();
}

export function useKeyboardNavigation() {
  const {
    authOpen,
    addMovieState,
    editMovieId,
    ratingMovieId,
    filterOpen,
    commandSearchOpen,
    settingsState,
    selectedMovieId,
    selectedProfileId,
    selectedPersonId,
    setAddMovieState,
    closeMoviePage,
    closeProfilePage,
    closePersonPage
  } = useApp();

  useEffect(() => {
    const hasModalOpen = Boolean(
      authOpen || editMovieId || ratingMovieId || filterOpen || commandSearchOpen || settingsState.open
    );

    const handleKeyDown = (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (hasModalOpen) return;
      if (isEditableTarget(event.target)) return;

      const { code } = event;

      // Sidebar arrow navigation
      const sidebar = document.getElementById("app-sidebar");
      if (sidebar && sidebar.contains(document.activeElement)) {
        const items = Array.from(
          sidebar.querySelectorAll(".sidebar-search-trigger, .sidebar-item, .sidebar-user-badge, .sidebar-auth-button")
        ).filter((el) => el.offsetParent !== null);
        const idx = items.indexOf(document.activeElement);

        if (code === "ArrowDown" || code === "ArrowUp") {
          if (!items.length) return;
          event.preventDefault();
          const dir = code === "ArrowDown" ? 1 : -1;
          const nextIdx = idx === -1 ? 0 : Math.max(0, Math.min(items.length - 1, idx + dir));
          items[nextIdx]?.focus();
          return;
        }

        if (code === "ArrowRight") {
          event.preventDefault();
          const boardTarget = document.querySelector(
            ".home-slider-actions .movie-action-pill, .home-slider, #movie-list .movie-card, .board button, .board a"
          );
          boardTarget?.focus();
          return;
        }
      }

      if (code === "Escape") {
        if (addMovieState.open) {
          event.preventDefault();
          setAddMovieState({ open: false, stage: "form" });
        } else if (selectedPersonId) {
          event.preventDefault();
          closePersonPage();
        } else if (selectedProfileId) {
          event.preventDefault();
          closeProfilePage();
        } else if (selectedMovieId) {
          event.preventDefault();
          closeMoviePage();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    authOpen,
    addMovieState.open,
    editMovieId,
    ratingMovieId,
    filterOpen,
    commandSearchOpen,
    settingsState.open,
    selectedMovieId,
    selectedProfileId,
    selectedPersonId,
    setAddMovieState,
    closeMoviePage,
    closeProfilePage,
    closePersonPage
  ]);
}

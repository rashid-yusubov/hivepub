import { useEffect } from "react";
import { useApp } from "../context/AppContext";

export function useKeyboardNavigation() {
  const {
    authOpen,
    addMovieState,
    ratingMovieId,
    filterOpen,
    commandSearchOpen,
    settingsState,
    selectedMovieId,
    selectedProfileId,
    selectedPersonId,
    selectedTmdbMovieId,
    setAddMovieState,
    closeMoviePage,
    closeProfilePage,
    closePersonPage,
    closeTmdbMoviePage
  } = useApp();

  useEffect(() => {
    const hasModalOpen = Boolean(
      authOpen || ratingMovieId || filterOpen || commandSearchOpen || settingsState.open
    );

    const handleKeyDown = (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.code !== "Escape") return;
      if (event.defaultPrevented || hasModalOpen) return;
      if (document.querySelector("dialog[open], .spotlight-backdrop, .list-status-popover, .list-status-backdrop")) {
        return;
      }

      if (addMovieState.open) {
        event.preventDefault();
        setAddMovieState({ open: false, stage: "form" });
      } else if (selectedTmdbMovieId) {
        event.preventDefault();
        closeTmdbMoviePage();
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
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    authOpen,
    addMovieState.open,
    ratingMovieId,
    filterOpen,
    commandSearchOpen,
    settingsState.open,
    selectedMovieId,
    selectedProfileId,
    selectedPersonId,
    selectedTmdbMovieId,
    setAddMovieState,
    closeMoviePage,
    closeProfilePage,
    closePersonPage,
    closeTmdbMoviePage
  ]);
}

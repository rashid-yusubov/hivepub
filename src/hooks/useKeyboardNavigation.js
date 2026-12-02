import { useEffect } from "react";
import { useApp } from "../context/AppContext";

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
      if (event.code !== "Escape") return;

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

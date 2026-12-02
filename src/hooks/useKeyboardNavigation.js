import { useEffect } from "react";
import { useApp } from "../context/AppContext";

export function isEditableTarget(target) {
  if (!target || !(target instanceof Element)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest("[contenteditable='true']"));
}

export function useKeyboardNavigation() {
  const {
    currentUser,
    setActiveTab,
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
    setAuthOpen,
    closeMoviePage,
    closeProfilePage,
    closePersonPage,
    openProfilePage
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

      const navigateToTab = (tab) => {
        event.preventDefault();
        setAddMovieState({ open: false, stage: "form" });
        closeMoviePage();
        closeProfilePage();
        closePersonPage();
        setActiveTab(tab);
      };

      if (code === "Digit1") {
        navigateToTab("home");
        return;
      }
      if (code === "Digit2") {
        navigateToTab("watched");
        return;
      }
      if (code === "Digit3") {
        navigateToTab("planned");
        return;
      }
      if (code === "Digit4") {
        event.preventDefault();
        setAddMovieState({ open: false, stage: "form" });
        closeMoviePage();
        closePersonPage();
        if (!currentUser) setAuthOpen(true);
        else openProfilePage();
        return;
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
    currentUser,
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
    setActiveTab,
    setAddMovieState,
    setAuthOpen,
    closeMoviePage,
    closeProfilePage,
    closePersonPage,
    openProfilePage
  ]);
}

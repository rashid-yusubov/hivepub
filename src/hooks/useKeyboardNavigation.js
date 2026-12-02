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
    activeTab,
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
    setCommandSearchOpen,
    setAddMovieState,
    setSettingsState,
    setAuthOpen,
    closeMoviePage,
    closeProfilePage,
    closePersonPage,
    openProfilePage,
    toggleTheme
  } = useApp();

  useEffect(() => {
    const hasModalOpen = Boolean(
      authOpen || editMovieId || ratingMovieId || filterOpen || commandSearchOpen || settingsState.open
    );

    const handleKeyDown = (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (hasModalOpen) return;
      if (isEditableTarget(event.target)) return;

      const { code, key } = event;

      const navigateToTab = (tab) => {
        event.preventDefault();
        setAddMovieState({ open: false, stage: "form" });
        closeMoviePage();
        closeProfilePage();
        closePersonPage();
        setActiveTab(tab);
      };

      // Section navigation: 1, 2, 3, 4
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

      // Search: /
      if (code === "Slash" || key === "/") {
        event.preventDefault();
        setCommandSearchOpen(true);
        return;
      }

      // Theme toggle: T
      if (code === "KeyT") {
        event.preventDefault();
        toggleTheme();
        return;
      }

      // Settings: S
      if (code === "KeyS") {
        event.preventDefault();
        setSettingsState({ open: true, section: currentUser ? "account" : "appearance" });
        return;
      }

      // Propose movie: N
      if (code === "KeyN") {
        event.preventDefault();
        if (!currentUser) setAuthOpen(true);
        else setCommandSearchOpen(true);
        return;
      }

      // Escape: back from detail/profile/person/add pages (unless inline edit handled locally)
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
    activeTab,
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
    setCommandSearchOpen,
    setAddMovieState,
    setSettingsState,
    setAuthOpen,
    closeMoviePage,
    closeProfilePage,
    closePersonPage,
    openProfilePage,
    toggleTheme
  ]);
}

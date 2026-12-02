import { useEffect, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { AppProvider, useApp } from "./context/AppContext";
import { Sidebar } from "./components/Sidebar";
import { MobileBottomNav } from "./components/MobileBottomNav";
import { useKeyboardNavigation } from "./hooks/useKeyboardNavigation";
import { MovieList } from "./components/MovieList";
import { HomePage } from "./components/HomePage";
import { MoviePage } from "./components/MoviePage";
import { ProfilePage } from "./components/ProfilePage";
import { PersonPage } from "./components/PersonPage";
import { AuthDialog } from "./components/AuthDialog";
import { AddMoviePage } from "./components/AddMoviePage";
import { RatingDialog } from "./components/RatingDialog";
import { FilterDialog } from "./components/FilterDialog";
import { SettingsDialog } from "./components/SettingsDialog";
import { SearchDialog } from "./components/SearchDialog";
import { ToastRegion } from "./components/ToastRegion";

function AppShell() {
  const {
    authReady,
    authOpen,
    addMovieState,
    editMovieId,
    ratingMovieId,
    selectedMovieId,
    selectedProfileId,
    selectedPersonId,
    activeTab,
    searchQuery,
    filterOpen,
    commandSearchOpen,
    settingsState
  } = useApp();

  const [minDelayPassed, setMinDelayPassed] = useState(false);
  useKeyboardNavigation();

  useEffect(() => {
    const id = window.setTimeout(() => setMinDelayPassed(true), 600);
    return () => window.clearTimeout(id);
  }, []);

  const hasOpenModal = Boolean(
    authOpen || editMovieId || ratingMovieId || filterOpen || commandSearchOpen || settingsState.open
  );

  useEffect(() => {
    document.body.classList.toggle("modal-open", hasOpenModal);
  }, [hasOpenModal]);

  const showPreloader = !(authReady && minDelayPassed);

  const viewKey = addMovieState.open
    ? "add-movie"
    : selectedMovieId
      ? `movie-${selectedMovieId}`
      : selectedPersonId
        ? `person-${selectedPersonId}`
        : selectedProfileId
          ? `profile-${selectedProfileId}`
          : activeTab === "home" && !searchQuery.trim()
            ? "home"
            : `list-${activeTab}`;

  const currentView = addMovieState.open ? (
    <AddMoviePage />
  ) : selectedMovieId ? (
    <MoviePage />
  ) : selectedPersonId ? (
    <PersonPage />
  ) : selectedProfileId ? (
    <ProfilePage />
  ) : activeTab === "home" && !searchQuery.trim() ? (
    <HomePage />
  ) : (
    <MovieList />
  );

  return (
    <>
      <div id="app-preloader" className={`app-preloader${showPreloader ? "" : " is-hidden"}`} aria-hidden={!showPreloader}>
        <img className="app-preloader-logo" src="./assets/images/logo.svg" alt="" />
      </div>

      <div id="app-shell" className="page-shell">
        <Sidebar />
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={viewKey}
            className="app-view-transition"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            {currentView}
          </motion.div>
        </AnimatePresence>
      </div>

      <AuthDialog />
      <RatingDialog />
      <FilterDialog />
      <SettingsDialog />
      <SearchDialog />
      <MobileBottomNav />
      <ToastRegion />
    </>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AppProvider>
        <AppShell />
      </AppProvider>
    </MotionConfig>
  );
}

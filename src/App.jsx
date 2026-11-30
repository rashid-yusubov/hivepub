import { useEffect, useState } from "react";
import { AppProvider, useApp } from "./context/AppContext";
import { Sidebar } from "./components/Sidebar";
import { MovieList } from "./components/MovieList";
import { HomePage } from "./components/HomePage";
import { MoviePage } from "./components/MoviePage";
import { ProfilePage } from "./components/ProfilePage";
import { PersonPage } from "./components/PersonPage";
import { AuthDialog } from "./components/AuthDialog";
import { MovieFormDialog } from "./components/MovieFormDialog";
import { EditMovieDialog } from "./components/EditMovieDialog";
import { RatingDialog } from "./components/RatingDialog";
import { FilterDialog } from "./components/FilterDialog";
import { SettingsDialog } from "./components/SettingsDialog";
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
    settingsState
  } = useApp();

  const [minDelayPassed, setMinDelayPassed] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => setMinDelayPassed(true), 600);
    return () => window.clearTimeout(id);
  }, []);

  const hasOpenModal = Boolean(
    authOpen || addMovieState.open || editMovieId || ratingMovieId || filterOpen || settingsState.open
  );

  useEffect(() => {
    document.body.classList.toggle("modal-open", hasOpenModal);
  }, [hasOpenModal]);

  const showPreloader = !(authReady && minDelayPassed);

  return (
    <>
      <div id="app-preloader" className={`app-preloader${showPreloader ? "" : " is-hidden"}`} aria-hidden={!showPreloader}>
        <img className="app-preloader-logo" src="./assets/images/logo.svg" alt="" />
      </div>

      <div id="app-shell" className="page-shell">
        <Sidebar />
        {selectedMovieId ? (
          <MoviePage />
        ) : selectedPersonId ? (
          <PersonPage />
        ) : selectedProfileId ? (
          <ProfilePage />
        ) : activeTab === "home" && !searchQuery.trim() ? (
          <HomePage />
        ) : (
          <MovieList />
        )}
      </div>

      <AuthDialog />
      <MovieFormDialog />
      <EditMovieDialog />
      <RatingDialog />
      <FilterDialog />
      <SettingsDialog />
      <ToastRegion />
    </>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}

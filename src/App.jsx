import { useEffect } from "react";
import { AppProvider, useApp } from "./context/AppContext";
import { Sidebar } from "./components/Sidebar";
import { MobileBottomNav } from "./components/MobileBottomNav";
import { useKeyboardNavigation } from "./hooks/useKeyboardNavigation";
import { MovieList } from "./components/MovieList";
import { HomePage } from "./components/HomePage";
import { MoviePage } from "./components/MoviePage";
import { ProfilePage } from "./components/ProfilePage";
import { PersonPage } from "./components/PersonPage";
import { TmdbMoviePage } from "./components/TmdbMoviePage";
import { SearchPage } from "./components/SearchPage";
import { RatingsPage } from "./components/RatingsPage";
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
    ratingMovieId,
    selectedMovieId,
    selectedProfileId,
    selectedPersonId,
    selectedTmdbMovieId,
    searchPageOpen,
    activeTab,
    searchQuery,
    filterOpen,
    commandSearchOpen,
    settingsState
  } = useApp();

  useKeyboardNavigation();

  useEffect(() => {
    const preloader = document.getElementById("app-preloader");
    if (!preloader) return undefined;

    const hidePreloader = () => {
      if (preloader.classList.contains("is-hidden")) return;
      preloader.setAttribute("aria-hidden", "true");
      preloader.classList.add("is-hidden");
      window.setTimeout(() => {
        preloader.remove();
      }, 240);
    };

    if (authReady) {
      hidePreloader();
      return undefined;
    }

    const fallbackId = window.setTimeout(hidePreloader, 4500);
    return () => window.clearTimeout(fallbackId);
  }, [authReady]);

  const hasOpenModal = Boolean(
    authOpen || ratingMovieId || filterOpen || commandSearchOpen || settingsState.open
  );

  useEffect(() => {
    document.body.classList.toggle("modal-open", hasOpenModal);
  }, [hasOpenModal]);

  return (
    <>
      <div id="app-shell" className="page-shell">
        <Sidebar />
        {addMovieState.open ? (
          <AddMoviePage />
        ) : selectedMovieId ? (
          <MoviePage />
        ) : selectedTmdbMovieId ? (
          <TmdbMoviePage />
        ) : selectedPersonId ? (
          <PersonPage />
        ) : selectedProfileId ? (
          <ProfilePage />
        ) : searchPageOpen ? (
          <SearchPage />
        ) : activeTab === "ratings" ? (
          <RatingsPage />
        ) : activeTab === "home" && !searchQuery.trim() ? (
          <HomePage />
        ) : (
          <MovieList />
        )}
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
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}

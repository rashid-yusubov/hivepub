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
    commandSearchOpen,
    addMovieState,
    setCommandSearchOpen,
    setAddMovieState,
    closeMoviePage,
    closeProfilePage,
    closePersonPage,
    openProfilePage,
    setAuthOpen
  } = useApp();

  const onMainCanvas = !selectedMovieId && !selectedPersonId && !selectedProfileId && !addMovieState.open && !commandSearchOpen;
  const isHomeActive = onMainCanvas && activeTab === "home";
  const isSearchActive = commandSearchOpen;
  const isLibraryActive = onMainCanvas && (activeTab === "watched" || activeTab === "planned");
  const isProfileActive = !commandSearchOpen && Boolean(selectedProfileId);

  const activeIndex = isHomeActive
    ? 0
    : isSearchActive
      ? 1
      : isLibraryActive
        ? 2
        : isProfileActive
          ? 3
          : -1;

  const navigateTab = (tab) => {
    setCommandSearchOpen(false);
    setAddMovieState({ open: false, stage: "form" });
    closeMoviePage();
    closeProfilePage();
    closePersonPage();
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <nav className="mobile-bottom-nav" aria-label="Нижняя навигация">
      <span
        className={`mobile-nav-indicator${activeIndex < 0 ? " is-hidden" : ""}`}
        style={{
          transform: `translateX(${Math.max(0, activeIndex) * 100}%)`
        }}
        aria-hidden="true"
      />
      <button
        type="button"
        className={`mobile-nav-item${isHomeActive ? " is-active" : ""}`}
        aria-current={isHomeActive ? "page" : undefined}
        onClick={() => navigateTab("home")}
      >
        <Home size={20} strokeWidth={isHomeActive ? 2.3 : 1.9} aria-hidden="true" />
        <span>Главная</span>
      </button>

      <button
        type="button"
        className={`mobile-nav-item${isSearchActive ? " is-active" : ""}`}
        aria-current={isSearchActive ? "page" : undefined}
        onClick={() => setCommandSearchOpen(true)}
      >
        <Search size={20} strokeWidth={isSearchActive ? 2.3 : 1.9} aria-hidden="true" />
        <span>Поиск</span>
      </button>

      <button
        type="button"
        className={`mobile-nav-item${isLibraryActive ? " is-active" : ""}`}
        aria-current={isLibraryActive ? "page" : undefined}
        onClick={() => navigateTab(activeTab === "planned" ? "planned" : "watched")}
      >
        <Film size={20} strokeWidth={isLibraryActive ? 2.3 : 1.9} aria-hidden="true" />
        <span>Библиотека</span>
      </button>

      <button
        type="button"
        className={`mobile-nav-item${isProfileActive ? " is-active" : ""}`}
        aria-current={isProfileActive ? "page" : undefined}
        onClick={() => {
          setCommandSearchOpen(false);
          setAddMovieState({ open: false, stage: "form" });
          closeMoviePage();
          closePersonPage();
          if (!currentUser) {
            setAuthOpen(true);
          } else {
            openProfilePage();
          }
        }}
      >
        {currentUser ? (
          <UserAvatar user={currentUser} size="xs" className="mobile-nav-avatar" />
        ) : (
          <User size={20} strokeWidth={isProfileActive ? 2.3 : 1.9} aria-hidden="true" />
        )}
        <span>Профиль</span>
      </button>
    </nav>
  );
}

import { useEffect, useRef, useState } from "react";
import { Bookmark, Film, Home, LogIn, LogOut, Menu, Monitor, Moon, Search, Settings, Star, Sun, User, X } from "lucide-react";
import { useApp } from "../context/AppContext";
import { getUserLabel } from "../lib/utils";
import { UserAvatar } from "./UserAvatar";

const SIDEBAR_COLLAPSED_KEY = "pidr-sidebar-collapsed-v1";

export function Sidebar() {
  const {
    currentUser,
    movies,
    myLibrary,
    activeTab,
    setActiveTab,
    setAuthOpen,
    setSettingsState,
    setAddMovieState,
    setCommandSearchOpen,
    searchPageOpen,
    openSearchPage,
    openProfilePage,
    theme,
    toggleTheme,
    logout
  } = useApp();

  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const searchInputRef = useRef(null);
  const userWrapRef = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, collapsed ? "1" : "0");
    } catch {
      // ignore
    }
  }, [collapsed]);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (userWrapRef.current && !userWrapRef.current.contains(event.target)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener("click", handleOutsideClick);
    return () => document.removeEventListener("click", handleOutsideClick);
  }, []);

  const plannedCount = movies.filter((m) => m.status === "planned").length;
  const watchedCount = currentUser
    ? myLibrary.filter((entry) => entry.status === "watched").length
    : 0;

  const handleTabSelect = (tab) => {
    setAddMovieState({ open: false, stage: "form" });
    setActiveTab(tab);
    setMobileOpen(false);
  };

  return (
    <>
      {mobileOpen ? (
        <div className="sidebar-backdrop" onClick={() => setMobileOpen(false)} />
      ) : null}

      <header className="mobile-topbar">
        <button
          className="brand-bar brand-bar-btn"
          type="button"
          title="На главную"
          onClick={() => handleTabSelect("home")}
        >
          <img src="./assets/images/logo.svg" alt="" height="30" />
          <span className="brand-name">ИДР</span>
        </button>
      </header>

      <aside
        id="app-sidebar"
        className={`app-sidebar${collapsed ? " is-collapsed" : ""}${mobileOpen ? " is-mobile-open" : ""}`}
        aria-label="Боковая навигация"
      >
        <div className="sidebar-top">
          <div className="sidebar-header">
            <button
              className="brand-bar brand-bar-btn sidebar-brand"
              type="button"
              title="На главную"
              onClick={() => handleTabSelect("home")}
            >
              <img src="./assets/images/logo.svg" alt="" height="34" />
              <span className="brand-name">ИДР</span>
            </button>
            <button
              id="sidebar-toggle"
              className="sidebar-toggle"
              type="button"
              aria-expanded={!collapsed}
              aria-label={collapsed ? "Развернуть боковую панель" : "Свернуть боковую панель"}
              title={collapsed ? "Развернуть панель" : "Свернуть панель"}
              onClick={() => setCollapsed((prev) => !prev)}
            >
              <img
                className="sidebar-collapsed-logo"
                src="./assets/images/logo.svg"
                alt=""
                width="26"
                height="26"
                aria-hidden="true"
              />
              <svg className="sidebar-toggle-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="4" width="18" height="16" rx="3" />
                <line className="sidebar-toggle-divider" x1="9" y1="4" x2="9" y2="20" />
              </svg>
            </button>
          </div>

          <div className={`search-field sidebar-search sidebar-search-row${searchPageOpen ? " is-active" : ""}`}>
            <button
              className="sidebar-search-main"
              type="button"
              title="Поиск фильмов"
              aria-current={searchPageOpen ? "page" : undefined}
              onClick={() => {
                setMobileOpen(false);
                openSearchPage();
              }}
            >
              <Search size={18} className="sidebar-search-icon" aria-hidden="true" />
              <span className="sidebar-search-placeholder">Поиск...</span>
            </button>
            <button
              className="sidebar-search-kbd"
              type="button"
              title="Быстрый поиск (Ctrl+K)"
              aria-label="Открыть быстрый поиск (Ctrl+K)"
              onClick={() => {
                setMobileOpen(false);
                setCommandSearchOpen(true);
              }}
            >
              Ctrl K
            </button>
          </div>

          <nav className="sidebar-nav" aria-label="Разделы">
            <div className="sidebar-group">
              <div className="sidebar-group-items" role="tablist" aria-label="Разделы фильмов">
                <button
                  className={`sidebar-item${!searchPageOpen && activeTab === "home" ? " is-active" : ""}`}
                  type="button"
                  role="tab"
                  aria-selected={!searchPageOpen && activeTab === "home"}
                  title="Главная"
                  onClick={() => handleTabSelect("home")}
                >
                  <Home size={18} className="sidebar-item-icon" aria-hidden="true" />
                  <span className="sidebar-item-label">Главная</span>
                </button>
                <button
                  className={`sidebar-item${!searchPageOpen && activeTab === "ratings" ? " is-active" : ""}`}
                  type="button"
                  role="tab"
                  aria-selected={!searchPageOpen && activeTab === "ratings"}
                  title="Оценки"
                  onClick={() => handleTabSelect("ratings")}
                >
                  <Star size={18} className="sidebar-item-icon" aria-hidden="true" />
                  <span className="sidebar-item-label">Оценки</span>
                </button>
                <button
                  className={`sidebar-item${!searchPageOpen && activeTab === "watched" ? " is-active" : ""}`}
                  type="button"
                  role="tab"
                  aria-selected={!searchPageOpen && activeTab === "watched"}
                  title="Просмотренные"
                  onClick={() => handleTabSelect("watched")}
                >
                  <Film size={18} className="sidebar-item-icon" aria-hidden="true" />
                  <span className="sidebar-item-label">Просмотренные</span>
                  <span className="sidebar-item-count">{watchedCount}</span>
                </button>
                <button
                  className={`sidebar-item${!searchPageOpen && activeTab === "planned" ? " is-active" : ""}`}
                  type="button"
                  role="tab"
                  aria-selected={!searchPageOpen && activeTab === "planned"}
                  title="К просмотру"
                  onClick={() => handleTabSelect("planned")}
                >
                  <Bookmark size={18} className="sidebar-item-icon" aria-hidden="true" />
                  <span className="sidebar-item-label">К просмотру</span>
                  <span className="sidebar-item-count">{plannedCount}</span>
                </button>
              </div>
            </div>
          </nav>
        </div>

        <div className="sidebar-footer">
          {!currentUser ? (
            <button
              className="button button-light sidebar-auth-button"
              type="button"
              title="Войти"
              onClick={() => {
                setMobileOpen(false);
                setAuthOpen(true);
              }}
            >
              <span className="button-content">
                <LogIn size={17} aria-hidden="true" />
                <span id="auth-button-label">Войти</span>
              </span>
            </button>
          ) : (
            <div ref={userWrapRef} className="user-menu-wrap sidebar-user-wrap">
              <button
                id="current-user-badge"
                className="user-badge user-badge-button sidebar-user-badge"
                type="button"
                aria-haspopup="menu"
                aria-expanded={userMenuOpen}
                onClick={(e) => {
                  e.stopPropagation();
                  setUserMenuOpen((prev) => !prev);
                }}
              >
                <UserAvatar user={currentUser} size="sm" />
                <span className="user-badge-name">{getUserLabel(currentUser)}</span>
              </button>
              {userMenuOpen ? (
                <div className="user-menu sidebar-user-menu" role="menu">
                  <button
                    className="button button-secondary user-menu-action"
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setUserMenuOpen(false);
                      setMobileOpen(false);
                      setAddMovieState({ open: false, stage: "form" });
                      openProfilePage();
                    }}
                  >
                    <span className="button-content">
                      <User size={15} aria-hidden="true" />
                      <span>Профиль</span>
                    </span>
                  </button>
                  <button
                    className="button button-secondary user-menu-action"
                    type="button"
                    role="menuitem"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleTheme();
                    }}
                  >
                    <span className="button-content">
                      {theme === "system" ? (
                        <Monitor size={15} aria-hidden="true" />
                      ) : theme === "light" ? (
                        <Sun size={15} aria-hidden="true" />
                      ) : (
                        <Moon size={15} aria-hidden="true" />
                      )}
                      <span>
                        {theme === "system" ? "Тема: Системная" : theme === "light" ? "Тема: Светлая" : "Тема: Тёмная"}
                      </span>
                    </span>
                  </button>
                  <button
                    className="button button-secondary user-menu-action"
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setUserMenuOpen(false);
                      setMobileOpen(false);
                      setSettingsState({ open: true, section: "account" });
                    }}
                  >
                    <span className="button-content">
                      <Settings size={15} aria-hidden="true" />
                      <span>Настройки</span>
                    </span>
                  </button>
                  <div className="user-menu-divider" role="separator" />
                  <button
                    className="button button-light user-menu-action user-menu-action-danger"
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setUserMenuOpen(false);
                      setMobileOpen(false);
                      void logout();
                    }}
                  >
                    <span className="button-content">
                      <LogOut size={15} aria-hidden="true" />
                      <span>Выйти</span>
                    </span>
                  </button>
                </div>
              ) : null}
            </div>
          )}
        </div>
      </aside>
    </>
  );
}

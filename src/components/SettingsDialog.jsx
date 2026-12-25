import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, ChevronRight, Clapperboard, Film, LogOut, Monitor, Moon, Palette, Sun, UserCircle, Users, X } from "lucide-react";
import { useApp } from "../context/AppContext";
import { formatAccountCreationDate, getUserInitial, getUserLabel, readImageFileAsDataUrl } from "../lib/utils";
import { ModalDialog, ModalHeader } from "./ModalDialog";
import { UserAvatar } from "./UserAvatar";

export function SettingsDialog() {
  const {
    currentUser,
    isAdmin,
    users,
    tmdbSettings,
    updateTmdbSettings,
    settingsState,
    setSettingsState,
    theme,
    setTheme,
    logout,
    setAddMovieState,
    saveProfile,
    exportMoviesJson,
    clearAllMovies,
    refreshAllMissingMoviesFromTmdb,
    showToast
  } = useApp();

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [photoURL, setPhotoURL] = useState("");
  const [proxyHostDraft, setProxyHostDraft] = useState("");
  const [bulkRefreshing, setBulkRefreshing] = useState(false);
  const [isMobile, setIsMobile] = useState(() => (
    typeof window !== "undefined" ? window.matchMedia("(max-width: 900px)").matches : false
  ));
  const [mobileSubpage, setMobileSubpage] = useState(null);
  const [themeSheetOpen, setThemeSheetOpen] = useState(false);

  const nameInputRef = useRef(null);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const mq = window.matchMedia("(max-width: 900px)");
    const onChange = (e) => setIsMobile(e.matches);
    setIsMobile(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (settingsState.open) {
      setMobileSubpage(null);
      setThemeSheetOpen(false);
    }
  }, [settingsState.open]);

  useEffect(() => {
    if (settingsState.open && currentUser) {
      setDisplayName(currentUser.displayName || "");
      setEmail(currentUser.email || "");
      setPhotoURL(currentUser.photoURL || "");
      setProxyHostDraft(tmdbSettings.tmdbProxyHost || "");
    }
  }, [settingsState.open, currentUser, tmdbSettings.tmdbProxyHost]);

  const allowedSections = isAdmin
    ? ["account", "appearance", "users", "tmdb", "films"]
    : currentUser
      ? ["account", "appearance", "films"]
      : ["appearance"];

  const activeSection = allowedSections.includes(settingsState.section) ? settingsState.section : "account";
  const handleClose = () => setSettingsState({ open: false, section: "account" });
  const switchSection = (section) => setSettingsState({ open: true, section });

  const handleAvatarFile = async (e) => {
    const file = e.currentTarget.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readImageFileAsDataUrl(file, { maxWidth: 256, maxHeight: 256, quality: 0.82 });
      setPhotoURL(dataUrl);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Не удалось прочитать файл.", "error", "profile");
    }
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    await saveProfile({ displayName: displayName.trim(), email, photoURL: photoURL.trim() });
  };

  const hasPasswordProvider = Boolean(currentUser?.providerData?.some((p) => p?.providerId === "password"));
  const avatarFallback = getUserInitial(currentUser);

  const sectionTitles = {
    account: "Аккаунт",
    appearance: "Внешний вид",
    users: "Пользователи",
    tmdb: "TMDB",
    films: "Фильмы"
  };

  const themeLabel = theme === "system" ? "Системная" : theme === "light" ? "Светлая" : "Тёмная";

  const openMobileSection = (section) => {
    switchSection(section);
    setMobileSubpage(section);
  };

  return (
    <ModalDialog open={settingsState.open} onClose={handleClose} className="settings-dialog">
      <div className="dialog-card modal-shell settings-shell">
        {isMobile ? (
          <header className="settings-mobile-header">
            <button
              className="icon-button settings-mobile-header-btn"
              type="button"
              aria-label={mobileSubpage ? "Назад" : "Закрыть"}
              onClick={() => {
                if (mobileSubpage) {
                  setMobileSubpage(null);
                } else {
                  handleClose();
                }
              }}
            >
              {mobileSubpage ? <ArrowLeft size={21} aria-hidden="true" /> : <X size={21} aria-hidden="true" />}
            </button>
            <h2 className="settings-mobile-title">
              {mobileSubpage ? (sectionTitles[activeSection] || "Настройки") : "Настройки"}
            </h2>
          </header>
        ) : (
          <ModalHeader
            title="Настройки"
            subtitle={sectionTitles[activeSection] || ""}
            onClose={handleClose}
          />
        )}

        {isMobile && !mobileSubpage ? (
          <div className="settings-mobile-menu">
            {currentUser ? (
              <button
                type="button"
                className="settings-mobile-profile-card"
                onClick={() => openMobileSection("account")}
              >
                <UserAvatar user={currentUser} size="lg" className="settings-mobile-profile-avatar" />
                <div className="settings-mobile-profile-copy">
                  <strong>{currentUser.displayName || "Участник"}</strong>
                  <span>{isAdmin ? "Администратор" : "Участник клуба"}</span>
                  {currentUser.email ? <span className="settings-mobile-profile-email">{currentUser.email}</span> : null}
                </div>
                <ChevronRight size={18} className="settings-mobile-chevron" aria-hidden="true" />
              </button>
            ) : null}

            <div className="settings-mobile-section">
              <span className="settings-mobile-group-label">Приложение</span>
              <div className="settings-mobile-group">
                <button
                  type="button"
                  className="settings-mobile-row"
                  onClick={() => setThemeSheetOpen(true)}
                >
                  <Palette size={20} className="settings-mobile-row-icon" aria-hidden="true" />
                  <div className="settings-mobile-row-copy">
                    <strong>Внешний вид</strong>
                    <span>{themeLabel}</span>
                  </div>
                  <ChevronRight size={18} className="settings-mobile-chevron" aria-hidden="true" />
                </button>
                {currentUser ? (
                  <button
                    type="button"
                    className="settings-mobile-row"
                    onClick={() => openMobileSection("films")}
                  >
                    <Clapperboard size={20} className="settings-mobile-row-icon" aria-hidden="true" />
                    <div className="settings-mobile-row-copy">
                      <strong>Фильмы</strong>
                      <span>Каталог и экспорт</span>
                    </div>
                    <ChevronRight size={18} className="settings-mobile-chevron" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            </div>

            {isAdmin ? (
              <div className="settings-mobile-section">
                <span className="settings-mobile-group-label">Управление</span>
                <div className="settings-mobile-group">
                  <button
                    type="button"
                    className="settings-mobile-row"
                    onClick={() => openMobileSection("users")}
                  >
                    <Users size={20} className="settings-mobile-row-icon" aria-hidden="true" />
                    <div className="settings-mobile-row-copy">
                      <strong>Пользователи</strong>
                      <span>Участники и роли</span>
                    </div>
                    <ChevronRight size={18} className="settings-mobile-chevron" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="settings-mobile-row"
                    onClick={() => openMobileSection("tmdb")}
                  >
                    <Film size={20} className="settings-mobile-row-icon" aria-hidden="true" />
                    <div className="settings-mobile-row-copy">
                      <strong>TMDB</strong>
                      <span>Постеры и прокси</span>
                    </div>
                    <ChevronRight size={18} className="settings-mobile-chevron" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ) : null}

            {currentUser ? (
              <button
                type="button"
                className="settings-mobile-logout-btn"
                onClick={async () => {
                  handleClose();
                  await logout();
                }}
              >
                <LogOut size={18} aria-hidden="true" />
                <span>Выйти из аккаунта</span>
              </button>
            ) : null}
          </div>
        ) : (
        <div className="settings-layout">
          {!isMobile ? (
          <aside className="settings-sidebar" aria-label="Разделы настроек">
            {currentUser ? (
              <button
                className={`settings-nav-button${activeSection === "account" ? " is-active" : ""}`}
                type="button"
                onClick={() => switchSection("account")}
              >
                <span className="button-content">
                  <UserCircle size={17} className="button-icon" aria-hidden="true" />
                  <span>Аккаунт</span>
                </span>
              </button>
            ) : null}
            <button
              className={`settings-nav-button${activeSection === "appearance" ? " is-active" : ""}`}
              type="button"
              onClick={() => switchSection("appearance")}
            >
              <span className="button-content">
                <Palette size={17} className="button-icon" aria-hidden="true" />
                <span>Внешний вид</span>
              </span>
            </button>
            {isAdmin ? (
              <>
                <button
                  className={`settings-nav-button${activeSection === "users" ? " is-active" : ""}`}
                  type="button"
                  onClick={() => switchSection("users")}
                >
                  <span className="button-content">
                    <Users size={17} className="button-icon" aria-hidden="true" />
                    <span>Пользователи</span>
                  </span>
                </button>
                <button
                  className={`settings-nav-button${activeSection === "tmdb" ? " is-active" : ""}`}
                  type="button"
                  onClick={() => switchSection("tmdb")}
                >
                  <span className="button-content">
                    <Film size={17} className="button-icon" aria-hidden="true" />
                    <span>TMDB</span>
                  </span>
                </button>
              </>
            ) : null}
            {currentUser ? (
              <button
                className={`settings-nav-button${activeSection === "films" ? " is-active" : ""}`}
                type="button"
                onClick={() => switchSection("films")}
              >
                <span className="button-content">
                  <Clapperboard size={17} className="button-icon" aria-hidden="true" />
                  <span>Фильмы</span>
                </span>
              </button>
            ) : null}
          </aside>
          ) : null}

          <div className="settings-content">
            {activeSection === "account" ? (
              <form className="grok-settings-stack" onSubmit={handleProfileSubmit}>
                <div className="grok-group">
                  <span className="grok-group-label">Аккаунт</span>
                  <div className="grok-card">
                    <div className="grok-row grok-profile-row">
                      <div className="grok-profile-left">
                        <div
                          className="profile-avatar-preview grok-avatar"
                          aria-hidden="true"
                          style={photoURL ? { backgroundImage: `url("${photoURL.replace(/"/g, '\\"')}")` } : undefined}
                        >
                          {photoURL ? "" : avatarFallback}
                        </div>
                        <div className="grok-profile-meta">
                          <strong>{currentUser?.displayName || currentUser?.email || "Пользователь"}</strong>
                          <span>{currentUser?.email || "Почта не указана"}</span>
                        </div>
                      </div>
                      <div className="grok-row-actions">
                        <label className="button button-secondary grok-mini-btn grok-file-btn">
                          <span>Сменить фото</span>
                          <input type="file" accept="image/*" hidden onChange={handleAvatarFile} />
                        </label>
                        {photoURL ? (
                          <button
                            className="button button-secondary grok-mini-btn"
                            type="button"
                            onClick={() => setPhotoURL("")}
                          >
                            Убрать
                          </button>
                        ) : null}
                      </div>
                    </div>

                    <div className="grok-row">
                      <span className="grok-row-key">Полное имя</span>
                      <input
                        ref={nameInputRef}
                        className="grok-inline-input"
                        type="text"
                        maxLength={40}
                        placeholder="Ваше имя"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                      />
                    </div>

                    <div className="grok-row">
                      <span className="grok-row-key">Email</span>
                      <input
                        className="grok-inline-input"
                        type="email"
                        autoComplete="email"
                        required
                        disabled={isAdmin}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </div>

                    <div className="grok-row">
                      <span className="grok-row-key">Ссылка на аватар</span>
                      <input
                        className="grok-inline-input"
                        type="url"
                        placeholder="https://..."
                        value={photoURL}
                        onChange={(e) => setPhotoURL(e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                <div className="grok-group">
                  <span className="grok-group-label">Сведения</span>
                  <div className="grok-card">
                    <div className="grok-row">
                      <span className="grok-row-key">Вход по паролю</span>
                      <span className="grok-row-val">{hasPasswordProvider ? "Подключен" : "Не подключен"}</span>
                    </div>
                    <div className="grok-row">
                      <span className="grok-row-key">Аккаунт создан</span>
                      <span className="grok-row-val">{formatAccountCreationDate(currentUser?.metadata?.creationTime)}</span>
                    </div>
                  </div>
                </div>

                <div className="grok-footer">
                  <span className="grok-hint">
                    {isAdmin
                      ? "Почта администратора зафиксирована."
                      : "После смены почты может понадобиться повторный вход."}
                  </span>
                  <button className="button button-primary grok-save-btn" type="submit">
                    Сохранить профиль
                  </button>
                </div>
              </form>
            ) : null}

            {activeSection === "appearance" ? (
              <div className="grok-settings-stack">
                <div className="grok-group">
                  <span className="grok-group-label">Тема оформления</span>
                  <div className="grok-card">
                    <div className="grok-row">
                      <span className="grok-row-key">Цветовая схема</span>
                      <div className="settings-segmented" role="group" aria-label="Цветовая схема">
                        <button
                          className={`settings-segmented-btn${theme === "system" ? " is-active" : ""}`}
                          type="button"
                          aria-pressed={theme === "system"}
                          onClick={() => setTheme("system")}
                        >
                          <Monitor size={14} aria-hidden="true" />
                          <span>Системная</span>
                        </button>
                        <button
                          className={`settings-segmented-btn${theme === "dark" ? " is-active" : ""}`}
                          type="button"
                          aria-pressed={theme === "dark"}
                          onClick={() => setTheme("dark")}
                        >
                          <Moon size={14} aria-hidden="true" />
                          <span>Тёмная</span>
                        </button>
                        <button
                          className={`settings-segmented-btn${theme === "light" ? " is-active" : ""}`}
                          type="button"
                          aria-pressed={theme === "light"}
                          onClick={() => setTheme("light")}
                        >
                          <Sun size={14} aria-hidden="true" />
                          <span>Светлая</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}

            {activeSection === "users" && isAdmin ? (
              <div className="grok-settings-stack">
                <div className="grok-group">
                  <span className="grok-group-label">Участники ({users.length})</span>
                  <div className="grok-card">
                    {!users.length ? (
                      <div className="grok-row">
                        <span className="grok-row-key">Пользователей пока нет</span>
                      </div>
                    ) : (
                      users.map((user) => (
                        <div key={user.id} className="grok-row">
                          <span className="user-inline">
                            <UserAvatar user={user} size="xs" />
                            <span>{getUserLabel(user)}</span>
                          </span>
                          <span className="grok-row-val">
                            {user.roleView === "admin" ? "Администратор" : "Пользователь"}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="grok-group">
                  <span className="grok-group-label">Данные коллекции</span>
                  <div className="grok-card">
                    <div className="grok-row">
                      <span className="grok-row-key">Резервная копия JSON</span>
                      <button className="button button-secondary grok-mini-btn" type="button" onClick={exportMoviesJson}>
                        Экспорт
                      </button>
                    </div>
                    <div className="grok-row">
                      <span className="grok-row-key">Очистить все фильмы и оценки</span>
                      <button className="button button-secondary grok-mini-btn" type="button" onClick={() => void clearAllMovies()}>
                        Очистить всё
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}

            {activeSection === "tmdb" && isAdmin ? (
              <div className="grok-settings-stack">
                <div className="grok-group">
                  <span className="grok-group-label">Параметры TMDB</span>
                  <div className="grok-card">
                    <div className="grok-row">
                      <span className="grok-row-key">Язык данных</span>
                      <select
                        className="grok-inline-select"
                        value={tmdbSettings.tmdbLanguage}
                        onChange={(e) => void updateTmdbSettings({ tmdbLanguage: e.target.value })}
                      >
                        <option value="ru-RU">Русский</option>
                        <option value="en-US">English</option>
                      </select>
                    </div>
                    <div className="grok-row">
                      <span className="grok-row-key">Размер постеров</span>
                      <select
                        className="grok-inline-select"
                        value={tmdbSettings.tmdbPosterSize}
                        onChange={(e) => void updateTmdbSettings({ tmdbPosterSize: e.target.value })}
                      >
                        <option value="w342">Низкое</option>
                        <option value="w500">Среднее</option>
                        <option value="w780">Высокое</option>
                        <option value="original">Оригинал</option>
                      </select>
                    </div>
                    <div className="grok-row">
                      <span className="grok-row-key">Авто-прокси при сбое</span>
                      <label className="settings-switch">
                        <input
                          type="checkbox"
                          checked={tmdbSettings.tmdbAutoProxy}
                          onChange={(e) => void updateTmdbSettings({ tmdbAutoProxy: e.target.checked })}
                        />
                        <span className="settings-switch-track" />
                      </label>
                    </div>
                    <div className="grok-row">
                      <span className="grok-row-key">Всегда проксировать TMDB</span>
                      <label className="settings-switch">
                        <input
                          type="checkbox"
                          checked={tmdbSettings.tmdbUseProxy}
                          onChange={(e) => void updateTmdbSettings({ tmdbUseProxy: e.target.checked })}
                        />
                        <span className="settings-switch-track" />
                      </label>
                    </div>
                    <div className="grok-row">
                      <span className="grok-row-key">Прокси-домен</span>
                      <input
                        className="grok-inline-input"
                        type="text"
                        spellCheck={false}
                        placeholder="api.proxy.com"
                        disabled={!tmdbSettings.tmdbUseProxy && !tmdbSettings.tmdbAutoProxy}
                        value={proxyHostDraft}
                        onChange={(e) => setProxyHostDraft(e.target.value)}
                        onBlur={() => void updateTmdbSettings({ tmdbProxyHost: proxyHostDraft.trim() })}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ) : null}

            {activeSection === "films" ? (
              <div className="grok-settings-stack">
                <div className="grok-group">
                  <span className="grok-group-label">Действия</span>
                  <div className="grok-card">
                    <div className="grok-row">
                      <span className="grok-row-key">Добавить фильм вручную без поиска TMDB</span>
                      <button
                        className="button button-primary grok-mini-btn"
                        type="button"
                        onClick={() => {
                          handleClose();
                          setAddMovieState({ open: true, stage: "form" });
                        }}
                      >
                        Открыть форму
                      </button>
                    </div>
                    {isAdmin ? (
                      <div className="grok-row">
                        <span className="grok-row-key">Обновить старые фильмы из TMDB (режиссёр, ID, хронометраж)</span>
                        <button
                          className="button button-secondary grok-mini-btn"
                          type="button"
                          disabled={bulkRefreshing}
                          onClick={async () => {
                            setBulkRefreshing(true);
                            try {
                              await refreshAllMissingMoviesFromTmdb();
                            } finally {
                              setBulkRefreshing(false);
                            }
                          }}
                        >
                          {bulkRefreshing ? "Обновление..." : "Обновить все"}
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
        )}

        {isMobile && themeSheetOpen ? (
          <div className="settings-sheet-backdrop" onClick={() => setThemeSheetOpen(false)}>
            <div
              className="settings-sheet"
              role="dialog"
              aria-label="Выбор темы"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="settings-sheet-handle" aria-hidden="true" />
              <h3 className="settings-sheet-title">Внешний вид</h3>
              <div className="settings-mobile-group">
                {[
                  { id: "system", label: "Системная", Icon: Monitor },
                  { id: "dark", label: "Тёмная", Icon: Moon },
                  { id: "light", label: "Светлая", Icon: Sun }
                ].map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    className="settings-mobile-row"
                    onClick={() => {
                      setTheme(id);
                      setThemeSheetOpen(false);
                    }}
                  >
                    <Icon size={20} className="settings-mobile-row-icon" aria-hidden="true" />
                    <div className="settings-mobile-row-copy">
                      <strong>{label}</strong>
                    </div>
                    {theme === id ? <Check size={18} className="settings-sheet-check" aria-hidden="true" /> : null}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </ModalDialog>
  );
}

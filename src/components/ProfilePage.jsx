import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  MessageSquare,
  Pencil,
  Search,
  Settings,
  Star,
  Upload,
  X
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { buildUnifiedUserLibrary, computeWatchStats, formatTotalWatchTime } from "../lib/library";
import { resolveTmdbPosterUrl } from "../lib/tmdb";
import {
  formatAccountCreationDate,
  getUserLabel,
  readImageFileAsDataUrl
} from "../lib/utils";
import { ListStatusMenu } from "./ListStatusMenu";
import { PosterSlot } from "./PosterSlot";
import { UserAvatar } from "./UserAvatar";

function formatShortDate(ms) {
  if (!ms) return "";
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "short",
    year: "numeric"
  }).format(d).replace(/\s*г\.?$/, "");
}

function LibraryArcGauge({ watchedCount, plannedCount }) {
  const total = watchedCount + plannedCount;
  const radius = 78;
  const strokeWidth = 15;
  const circumference = Math.PI * radius;
  const watchedRatio = total > 0 ? watchedCount / total : 0;
  const plannedRatio = total > 0 ? plannedCount / total : 0;

  const watchedLen = watchedRatio * circumference;
  const plannedLen = plannedRatio * circumference;
  const gap = watchedLen > 0 && plannedLen > 0 ? 7 : 0;

  return (
    <div className="pf-gauge-wrap">
      <div className="pf-gauge-stage">
        <svg viewBox="0 0 200 112" className="pf-gauge-svg" aria-hidden="true">
          <path
            d="M 22 98 A 78 78 0 0 1 178 98"
            fill="none"
            className="pf-gauge-track"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />
          {watchedLen > 0 ? (
            <path
              d="M 22 98 A 78 78 0 0 1 178 98"
              fill="none"
              className="pf-gauge-watched"
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={`${Math.max(2, watchedLen - gap)} ${circumference}`}
              strokeDashoffset="0"
            />
          ) : null}
          {plannedLen > 0 ? (
            <path
              d="M 22 98 A 78 78 0 0 1 178 98"
              fill="none"
              className="pf-gauge-planned"
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={`${Math.max(2, plannedLen - gap)} ${circumference}`}
              strokeDashoffset={-watchedLen}
            />
          ) : null}
        </svg>
        <div className="pf-gauge-center">
          <strong>{total}</strong>
          <span>{total === 1 ? "фильм" : total >= 2 && total <= 4 ? "фильма" : "фильмов"}</span>
        </div>
      </div>

      <div className="pf-gauge-legend">
        <div className="pf-legend-row">
          <span className="pf-legend-label"><i className="is-watched" aria-hidden="true" />Просмотрено</span>
          <strong>{watchedCount}</strong>
        </div>
        <div className="pf-legend-row">
          <span className="pf-legend-label"><i className="is-planned" aria-hidden="true" />К просмотру</span>
          <strong>{plannedCount}</strong>
        </div>
      </div>
    </div>
  );
}

export function ProfilePage() {
  const {
    currentUser,
    isAdmin,
    users,
    movies,
    myLibrary,
    subscribeUserLibrary,
    tmdbSettings,
    selectedProfileId,
    closeProfilePage,
    openMoviePage,
    openTmdbMoviePage,
    openSearchPage,
    saveProfile,
    showToast,
    setAuthOpen,
    setSettingsState
  } = useApp();

  const [tab, setTab] = useState("stats"); // "stats" | "lists" | "ratings" | "reviews" | "proposed"
  const [editing, setEditing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ displayName: "", email: "", photoURL: "" });
  const [listFilter, setListFilter] = useState("all");
  const [ratedSort, setRatedSort] = useState("rating-desc");
  const [proposedStatus, setProposedStatus] = useState("all");
  const [otherLibrary, setOtherLibrary] = useState([]);

  const recentStripRef = useRef(null);

  const targetUid = selectedProfileId === "me" ? currentUser?.uid || "" : selectedProfileId || "";
  const matchedUser = targetUid ? users.find((u) => u.id === targetUid) || null : null;
  const isOwnProfile = Boolean(currentUser && targetUid === currentUser.uid);
  const profileUser = matchedUser || (isOwnProfile ? currentUser : null);

  useEffect(() => {
    setEditing(false);
    setTab("stats");
    setListFilter("all");
    setRatedSort("rating-desc");
    setProposedStatus("all");
  }, [selectedProfileId]);

  useEffect(() => {
    if (!currentUser || !targetUid || isOwnProfile) {
      setOtherLibrary([]);
      return undefined;
    }
    return subscribeUserLibrary(targetUid, setOtherLibrary);
  }, [currentUser, targetUid, isOwnProfile, subscribeUserLibrary]);

  const profileLibrary = useMemo(() => (
    isOwnProfile
      ? myLibrary
      : buildUnifiedUserLibrary({
        libraryEntries: otherLibrary,
        movies,
        uid: targetUid
      })
  ), [isOwnProfile, myLibrary, otherLibrary, movies, targetUid]);
  const watchStats = useMemo(() => computeWatchStats(profileLibrary), [profileLibrary]);

  const recentWatched = useMemo(() => {
    return profileLibrary
      .filter((item) => item.status === "watched")
      .slice()
      .sort((a, b) => {
        const byDate = String(b.watchedAt || "").localeCompare(String(a.watchedAt || ""));
        if (byDate !== 0) return byDate;
        return (Number(b.updatedAtMs) || 0) - (Number(a.updatedAtMs) || 0);
      })
      .slice(0, 12);
  }, [profileLibrary]);

  const filteredLibrary = useMemo(() => {
    const base = listFilter === "all"
      ? profileLibrary
      : profileLibrary.filter((item) => item.status === listFilter);
    return base.slice().sort((a, b) => {
      const timeA = Number(a.updatedAtMs) || a.updatedAt?.toMillis?.() || 0;
      const timeB = Number(b.updatedAtMs) || b.updatedAt?.toMillis?.() || 0;
      return timeB - timeA || String(a.title || "").localeCompare(String(b.title || ""), "ru");
    });
  }, [profileLibrary, listFilter]);

  const { ratedMovies, userReviews, proposedMovies } = useMemo(() => {
    if (!targetUid) {
      return { ratedMovies: [], userReviews: [], proposedMovies: [] };
    }

    const rated = [];
    const reviews = [];
    const proposed = [];

    for (const movie of movies) {
      if (movie.createdBy === targetUid) proposed.push(movie);

      const ur = movie.userRatings?.[targetUid];
      if (movie.status !== "planned" && ur && Number(ur.value) > 0) {
        rated.push({ movie, rating: Number(ur.value) });
      }

      const rev = movie.userReviews?.[targetUid];
      if (rev?.text) {
        reviews.push({
          key: `${movie.id}:${targetUid}`,
          movie,
          rating: Number(ur?.value || 0),
          text: rev.text,
          updatedAtMs: Number(rev.updatedAtMs || 0)
        });
      }
    }

    rated.sort((a, b) => b.rating - a.rating || String(b.movie.watchedOn || "").localeCompare(String(a.movie.watchedOn || "")));
    reviews.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
    proposed.sort((a, b) => String(b.watchedOn || "").localeCompare(String(a.watchedOn || "")));

    return { ratedMovies: rated, userReviews: reviews, proposedMovies: proposed };
  }, [movies, targetUid]);

  const sortedRatedMovies = useMemo(() => {
    return ratedMovies.slice().sort((a, b) => {
      if (ratedSort === "rating-asc") return a.rating - b.rating;
      if (ratedSort === "year-desc") return Number(b.movie.year || 0) - Number(a.movie.year || 0);
      if (ratedSort === "title-asc") return String(a.movie.title || "").localeCompare(String(b.movie.title || ""), "ru");
      return b.rating - a.rating;
    });
  }, [ratedMovies, ratedSort]);

  const filteredProposedMovies = useMemo(() => {
    if (proposedStatus === "all") return proposedMovies;
    return proposedMovies.filter((m) =>
      proposedStatus === "planned" ? m.status === "planned" : m.status !== "planned"
    );
  }, [proposedMovies, proposedStatus]);

  if (!currentUser || !profileUser) {
    const needsAuth = !currentUser;
    return (
      <main className="board pf-board">
        <div className="empty-state movie-not-found">
          <h3>{needsAuth ? "Войдите в аккаунт" : "Профиль не найден"}</h3>
          <p>
            {needsAuth
              ? "Просмотр профилей и личной библиотеки доступен после авторизации."
              : "Возможно, пользователь ещё не загружен или ссылка устарела."}
          </p>
          {needsAuth ? (
            <button className="button button-primary" type="button" onClick={() => setAuthOpen(true)}>
              Войти
            </button>
          ) : (
            <button className="button button-primary" type="button" onClick={closeProfilePage}>
              Назад
            </button>
          )}
        </div>
      </main>
    );
  }

  const displayName = getUserLabel(profileUser);
  const showEmail = Boolean((isOwnProfile || isAdmin) && profileUser.email);
  const createdLabel = isOwnProfile && currentUser?.metadata?.creationTime
    ? formatAccountCreationDate(currentUser.metadata.creationTime)
    : "";

  const bestMovie = recentWatched[0] || ratedMovies[0]?.movie || proposedMovies[0] || null;
  const heroBackdropUrl = bestMovie?.poster ? resolveTmdbPosterUrl(bestMovie.poster, tmdbSettings) : "";
  const hasAnyStatsData = watchStats.total > 0 || ratedMovies.length > 0 || userReviews.length > 0 || proposedMovies.length > 0;

  const openLibraryItem = (item) => {
    if (item.movieId && movies.some((m) => m.id === item.movieId)) {
      openMoviePage(item.movieId);
    } else if (item.tmdbId) {
      const clubMatch = movies.find((m) => String(m.tmdbId || "") === item.tmdbId);
      if (clubMatch) openMoviePage(clubMatch.id);
      else openTmdbMoviePage(item.tmdbId);
    }
  };

  const scrollRecent = (dir) => {
    const el = recentStripRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(260, el.clientWidth * 0.78), behavior: "smooth" });
  };

  const startEditing = () => {
    if (!isOwnProfile || !currentUser) return;
    setForm({
      displayName: currentUser.displayName || profileUser.displayName || "",
      email: currentUser.email || profileUser.email || "",
      photoURL: currentUser.photoURL || profileUser.photoURL || ""
    });
    setEditing(true);
  };

  const handleAvatarFile = async (e) => {
    const file = e.currentTarget.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readImageFileAsDataUrl(file, { maxWidth: 256, maxHeight: 256, quality: 0.82 });
      setForm((prev) => ({ ...prev, photoURL: dataUrl }));
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Не удалось прочитать файл.", "error", "profile");
    }
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    if (!isOwnProfile) return;
    setSubmitting(true);
    try {
      const ok = await saveProfile({
        displayName: form.displayName.trim(),
        email: form.email,
        photoURL: form.photoURL.trim()
      });
      if (ok) setEditing(false);
    } finally {
      setSubmitting(false);
    }
  };

  const tabs = [
    { id: "stats", label: "Статистика" },
    { id: "lists", label: "Списки" },
    { id: "ratings", label: "Оценки" },
    { id: "reviews", label: "Комментарии" },
    { id: "proposed", label: "Предложил" }
  ];

  return (
    <main className="board pf-board">
      <div className="pf-page">
        <section className="pf-hero-shell">
          {heroBackdropUrl ? (
            <div
              className="pf-hero-bg"
              style={{ backgroundImage: `url("${heroBackdropUrl.replace(/"/g, '\\"')}")` }}
              aria-hidden="true"
            />
          ) : null}
          <div className="pf-hero-scrim" aria-hidden="true" />

          {!isOwnProfile ? (
            <button
              type="button"
              className="pf-mobile-back"
              aria-label="Назад"
              onClick={closeProfilePage}
            >
              <ArrowLeft size={19} aria-hidden="true" />
            </button>
          ) : null}

          <div className="pf-hero-inner">
            {editing && isOwnProfile ? (
              <form className="pf-edit-card" onSubmit={handleProfileSubmit}>
                <div className="pf-edit-avatar-col">
                  <UserAvatar
                    user={{ ...profileUser, photoURL: form.photoURL }}
                    size="xl"
                    className="pf-avatar"
                  />
                  <div className="pf-edit-avatar-actions">
                    <label className="movie-inline-upload-btn">
                      <Upload size={13} aria-hidden="true" />
                      <span>Сменить фото</span>
                      <input type="file" accept="image/*" hidden onChange={handleAvatarFile} />
                    </label>
                    {form.photoURL ? (
                      <button
                        type="button"
                        className="movie-inline-upload-btn"
                        onClick={() => setForm((p) => ({ ...p, photoURL: "" }))}
                      >
                        Убрать
                      </button>
                    ) : null}
                  </div>
                </div>

                <div className="pf-edit-fields">
                  <div className="movie-inline-fields-grid">
                    <label className="movie-inline-field">
                      <span>Имя</span>
                      <input
                        type="text"
                        className="movie-inline-input"
                        maxLength={40}
                        placeholder="Ваше имя"
                        value={form.displayName}
                        onChange={(e) => setForm((p) => ({ ...p, displayName: e.target.value }))}
                      />
                    </label>
                    <label className="movie-inline-field">
                      <span>Email</span>
                      <input
                        type="email"
                        className="movie-inline-input"
                        value={form.email}
                        disabled={isAdmin}
                        onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                      />
                    </label>
                  </div>
                  <div className="pf-edit-actions">
                    <button
                      type="submit"
                      className="movie-action-pill movie-action-pill-primary"
                      disabled={submitting}
                    >
                      <Check size={15} aria-hidden="true" />
                      <span>{submitting ? "Сохранение..." : "Сохранить"}</span>
                    </button>
                    <button
                      type="button"
                      className="movie-action-pill"
                      onClick={() => setEditing(false)}
                    >
                      <X size={15} aria-hidden="true" />
                      <span>Отмена</span>
                    </button>
                  </div>
                </div>
              </form>
            ) : (
              <div className="pf-hero">
                <UserAvatar user={profileUser} size="xl" className="pf-avatar" />

                <div className="pf-hero-copy">
                  <div className="pf-hero-title-row">
                    <h1 className="pf-name">{displayName}</h1>
                  </div>
                  {showEmail ? <p className="pf-sub">{profileUser.email}</p> : null}
                  {createdLabel ? (
                    <span className="pf-meta">
                      <Calendar size={13} aria-hidden="true" />
                      <span>В клубе с {createdLabel}</span>
                    </span>
                  ) : null}
                </div>

                {isOwnProfile ? (
                  <div className="pf-hero-actions">
                    <button type="button" className="pf-action-btn" onClick={startEditing}>
                      <Pencil size={14} aria-hidden="true" />
                      <span>Редактировать профиль</span>
                    </button>
                    <button
                      type="button"
                      className="pf-icon-btn"
                      aria-label="Настройки"
                      title="Настройки"
                      onClick={() => setSettingsState({ open: true, section: "account" })}
                    >
                      <Settings size={17} aria-hidden="true" />
                    </button>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </section>

        <div className="pf-content">
          <div className="pf-nav" role="tablist" aria-label="Разделы профиля">
            {tabs.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                className="pf-nav-tab"
                onClick={() => setTab(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>

          {tab === "stats" ? (
            !hasAnyStatsData ? (
              <div className="pf-empty-card">
                <div className="library-empty-icon" aria-hidden="true"><Bookmark size={22} /></div>
                <h2>Личная библиотека пока пуста</h2>
                <p>
                  {isOwnProfile
                    ? "Отмечайте фильмы через «+ В список» в поиске или оценивайте фильмы клуба — здесь появится ваша статистика и любимые жанры."
                    : "Пользователь пока не добавил фильмы в свои списки."}
                </p>
                {isOwnProfile ? (
                  <button
                    type="button"
                    className="pf-cta-btn"
                    onClick={() => openSearchPage()}
                  >
                    <Search size={15} aria-hidden="true" />
                    <span>Открыть поиск</span>
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="pf-bento">
                <section className="pf-card pf-gauge-card" aria-label="В списках">
                  <h2 className="pf-card-title">В списках</h2>
                  <LibraryArcGauge
                    watchedCount={watchStats.watchedCount}
                    plannedCount={watchStats.plannedCount}
                  />
                  <div className="pf-card-divider" />
                  <div className="pf-watchtime-row">
                    <span className="pf-watchtime-label">
                      <Clock size={15} aria-hidden="true" />
                      <span>Время просмотра</span>
                    </span>
                    <strong>{formatTotalWatchTime(watchStats.totalMinutes)}</strong>
                  </div>
                </section>

                <section className="pf-card pf-overview-card" aria-label="Обзор и жанры">
                  <div className="pf-kpi-strip">
                    <button type="button" className="pf-kpi-item" onClick={() => setTab("ratings")}>
                      <strong>{ratedMovies.length}</strong>
                      <span>Оценок</span>
                    </button>
                    <button type="button" className="pf-kpi-item" onClick={() => setTab("reviews")}>
                      <strong>{userReviews.length}</strong>
                      <span>Комментариев</span>
                    </button>
                    <button type="button" className="pf-kpi-item" onClick={() => setTab("proposed")}>
                      <strong>{proposedMovies.length}</strong>
                      <span>Предложил</span>
                    </button>
                  </div>

                  <div className="pf-card-divider" />

                  <div className="pf-genres-block">
                    <h2 className="pf-card-title">Любимые жанры</h2>
                    {watchStats.topGenres.length > 0 ? (
                      <div className="pf-genres-list">
                        {watchStats.topGenres.map((genre) => (
                          <div key={genre.name} className="pf-genre-row">
                            <span className="pf-genre-name">{genre.name}</span>
                            <div className="pf-genre-track">
                              <div className="pf-genre-fill" style={{ width: `${Math.max(6, genre.percent)}%` }} />
                            </div>
                            <span className="pf-genre-meta">
                              <strong>{genre.count}</strong>
                              <span>{genre.percent}%</span>
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="pf-muted-hint">Добавьте фильмы в списки, чтобы увидеть статистику по жанрам.</p>
                    )}
                  </div>
                </section>

                {recentWatched.length > 0 ? (
                  <section className="search-section pf-recent-section" aria-label="Недавно просмотрено">
                    <div className="search-section-head">
                      <h2 className="search-section-title">Недавно просмотрено</h2>
                      <div className="pf-shelf-controls">
                        <div className="home-strip-arrows">
                          <button type="button" className="home-strip-arrow" aria-label="Прокрутить влево" onClick={() => scrollRecent(-1)}>
                            <ChevronLeft size={16} />
                          </button>
                          <button type="button" className="home-strip-arrow" aria-label="Прокрутить вправо" onClick={() => scrollRecent(1)}>
                            <ChevronRight size={16} />
                          </button>
                        </div>
                        <button
                          type="button"
                          className="search-text-link"
                          onClick={() => {
                            setListFilter("watched");
                            setTab("lists");
                          }}
                        >
                          <span>Все</span>
                          <ArrowRight size={14} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                    <div ref={recentStripRef} className="search-poster-strip">
                      {recentWatched.map((item) => (
                        <div key={item.entryKey} className="search-poster-card search-strip-card">
                          <div className="search-poster-media">
                            <button type="button" className="search-poster-trigger" onClick={() => openLibraryItem(item)}>
                              <PosterSlot poster={item.poster} tmdbSettings={tmdbSettings} alt={`Постер: ${item.title}`} className="search-poster-slot" iconSize={26} />
                            </button>
                          </div>
                          <button type="button" className="search-poster-meta" onClick={() => openLibraryItem(item)}>
                            <strong title={item.title}>{item.title}</strong>
                            <span>{item.year || "Фильм"}</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  </section>
                ) : null}
              </div>
            )
          ) : null}

          {tab === "lists" ? (
            <section className="pf-tab-section">
              <div className="pf-subfilter-row">
                <div className="pf-filter-pills">
                  {[
                    { id: "all", label: `Все (${watchStats.total})` },
                    { id: "planned", label: `К просмотру (${watchStats.plannedCount})` },
                    { id: "watched", label: `Просмотрено (${watchStats.watchedCount})` }
                  ].map((pill) => (
                    <button
                      key={pill.id}
                      type="button"
                      className={`search-chip${listFilter === pill.id ? " is-active" : ""}`}
                      onClick={() => setListFilter(pill.id)}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>
              </div>

              {!filteredLibrary.length ? (
                <div className="library-empty">
                  <div className="library-empty-icon" aria-hidden="true"><Bookmark size={24} /></div>
                  <h2>Список пока пуст</h2>
                  <p>Добавляйте фильмы через кнопку «+ В список» в поиске или на странице фильма.</p>
                </div>
              ) : (
                <div className="search-poster-grid">
                  {filteredLibrary.map((item) => {
                    const clubMatch = item.movieId
                      ? movies.find((m) => m.id === item.movieId) || null
                      : (item.tmdbId ? movies.find((m) => String(m.tmdbId || "") === item.tmdbId) || null : null);
                    return (
                      <div key={item.entryKey} className="search-poster-card">
                        <div className="search-poster-media">
                          <button type="button" className="search-poster-trigger" onClick={() => openLibraryItem(item)}>
                            <PosterSlot poster={item.poster} tmdbSettings={tmdbSettings} alt={`Постер: ${item.title}`} className="search-poster-slot" iconSize={26} />
                          </button>
                          {isOwnProfile ? (
                            <ListStatusMenu
                              tmdbMovie={item.tmdbId ? { ...item, id: item.tmdbId } : null}
                              clubMovie={clubMatch}
                              variant="icon"
                            />
                          ) : null}
                        </div>
                        <button type="button" className="search-poster-meta" onClick={() => openLibraryItem(item)}>
                          <strong title={item.title}>{item.title}</strong>
                          <span>{item.year || "Фильм"}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          ) : null}

          {tab === "ratings" ? (
            <section className="pf-tab-section">
              {ratedMovies.length > 0 ? (
                <div className="pf-subfilter-row">
                  <select
                    className="library-select"
                    aria-label="Сортировка оценок"
                    value={ratedSort}
                    onChange={(e) => setRatedSort(e.target.value)}
                  >
                    <option value="rating-desc">Сначала высокие</option>
                    <option value="rating-asc">Сначала низкие</option>
                    <option value="year-desc">По году</option>
                    <option value="title-asc">По названию</option>
                  </select>
                </div>
              ) : null}

              {!sortedRatedMovies.length ? (
                <div className="library-empty">
                  <div className="library-empty-icon" aria-hidden="true"><Star size={24} /></div>
                  <h2>Оценок пока нет</h2>
                  <p>Здесь появятся все фильмы, которые оценил пользователь.</p>
                </div>
              ) : (
                <div className="search-poster-grid">
                  {sortedRatedMovies.map(({ movie, rating }) => (
                    <button key={movie.id} type="button" className="profile-movie-tile" onClick={() => openMoviePage(movie.id)}>
                      <PosterSlot poster={movie.poster} tmdbSettings={tmdbSettings} alt={`Постер: ${movie.title}`} className="profile-movie-poster">
                        <span className="profile-movie-badge">
                          <Star size={11} fill="currentColor" aria-hidden="true" />
                          <span>{rating.toFixed(1)}</span>
                        </span>
                      </PosterSlot>
                      <div className="profile-movie-meta">
                        <strong title={movie.title}>{movie.title}</strong>
                        <span>{movie.year || "Фильм"}</span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          ) : null}

          {tab === "reviews" ? (
            <section className="pf-tab-section">
              {!userReviews.length ? (
                <div className="library-empty">
                  <div className="library-empty-icon" aria-hidden="true"><MessageSquare size={24} /></div>
                  <h2>Комментариев пока нет</h2>
                  <p>Комментарии, оставленные к фильмам, будут отображаться здесь.</p>
                </div>
              ) : (
                <div className="reviews-feed">
                  {userReviews.map((review) => (
                    <article key={review.key} className="review-feed-card">
                      <button type="button" className="review-feed-poster-btn" onClick={() => openMoviePage(review.movie.id)}>
                        <PosterSlot poster={review.movie.poster} tmdbSettings={tmdbSettings} alt={`Постер: ${review.movie.title}`} className="review-feed-poster" iconSize={18} />
                      </button>
                      <div className="review-feed-body">
                        <div className="review-feed-head">
                          <button type="button" className="review-feed-movie" onClick={() => openMoviePage(review.movie.id)}>
                            {review.movie.title}{review.movie.year ? ` (${review.movie.year})` : ""}
                          </button>
                          <div className="pf-review-meta-right">
                            {review.rating > 0 ? (
                              <span className="review-feed-score">
                                <Star size={12} fill="currentColor" aria-hidden="true" />
                                <span>{review.rating.toFixed(1)}</span>
                              </span>
                            ) : null}
                            {review.updatedAtMs > 0 ? (
                              <span className="review-feed-date">{formatShortDate(review.updatedAtMs)}</span>
                            ) : null}
                          </div>
                        </div>
                        <p className="review-feed-text">{review.text}</p>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          ) : null}

          {tab === "proposed" ? (
            <section className="pf-tab-section">
              {proposedMovies.length > 0 ? (
                <div className="pf-subfilter-row">
                  <div className="pf-filter-pills">
                    {[
                      { id: "all", label: `Все (${proposedMovies.length})` },
                      { id: "planned", label: "К просмотру" },
                      { id: "watched", label: "Просмотрено" }
                    ].map((pill) => (
                      <button
                        key={pill.id}
                        type="button"
                        className={`search-chip${proposedStatus === pill.id ? " is-active" : ""}`}
                        onClick={() => setProposedStatus(pill.id)}
                      >
                        {pill.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {!filteredProposedMovies.length ? (
                <div className="library-empty">
                  <div className="library-empty-icon" aria-hidden="true"><Bookmark size={24} /></div>
                  <h2>Предложенных фильмов нет</h2>
                  <p>Фильмы, предложенные пользователем в общую очередь клуба, появятся здесь.</p>
                </div>
              ) : (
                <div className="search-poster-grid">
                  {filteredProposedMovies.map((movie) => (
                    <button key={movie.id} type="button" className="profile-movie-tile" onClick={() => openMoviePage(movie.id)}>
                      <PosterSlot poster={movie.poster} tmdbSettings={tmdbSettings} alt={`Постер: ${movie.title}`} className="profile-movie-poster" />
                      <div className="profile-movie-meta">
                        <strong title={movie.title}>{movie.title}</strong>
                        <span>{movie.year || "Фильм"}</span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          ) : null}
        </div>
      </div>
    </main>
  );
}

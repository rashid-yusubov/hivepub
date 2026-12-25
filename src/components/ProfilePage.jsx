import { useEffect, useMemo, useState } from "react";
import { Calendar, Check, ChevronRight, Pencil, Settings, Star, Upload, X } from "lucide-react";
import { useApp } from "../context/AppContext";
import { resolveTmdbPosterUrl } from "../lib/tmdb";
import { formatAccountCreationDate, getAverageRating, getRatingToneClass, getUserLabel, readImageFileAsDataUrl } from "../lib/utils";
import { PosterSlot } from "./PosterSlot";
import { UserAvatar } from "./UserAvatar";

function getTopGenre(ratedMovies, proposedMovies) {
  const counts = new Map();
  const preferred = ratedMovies.filter((item) => item.rating >= 7);
  const source = preferred.length ? preferred.map((i) => i.movie) : [...ratedMovies.map((i) => i.movie), ...proposedMovies];

  for (const movie of source) {
    if (!movie?.genre) continue;
    for (const raw of movie.genre.split(",")) {
      const genre = raw.trim();
      if (!genre) continue;
      counts.set(genre, (counts.get(genre) || 0) + 1);
    }
  }

  let bestGenre = "";
  let bestCount = 0;
  for (const [genre, count] of counts.entries()) {
    if (count > bestCount) {
      bestCount = count;
      bestGenre = genre;
    }
  }
  return bestGenre;
}

function ProfileMovieTile({ movie, badgeText, ratingValue = 0, tmdbSettings, onOpen }) {
  return (
    <button className="profile-movie-tile" type="button" onClick={() => onOpen(movie.id)}>
      <PosterSlot
        poster={movie.poster}
        tmdbSettings={tmdbSettings}
        alt={`Постер: ${movie.title}`}
        className="profile-movie-poster"
      >
        {badgeText ? (
          <span className={`profile-movie-badge ${ratingValue > 0 ? getRatingToneClass(ratingValue) : ""}`}>
            {ratingValue > 0 ? <Star size={11} fill="currentColor" aria-hidden="true" /> : null}
            <span>{badgeText}</span>
          </span>
        ) : null}
      </PosterSlot>
      <div className="profile-movie-meta">
        <strong title={movie.title}>{movie.title}</strong>
        <span>{[movie.year, movie.genre].filter(Boolean).join(" • ") || "Фильм"}</span>
      </div>
    </button>
  );
}

export function ProfilePage() {
  const {
    currentUser,
    isAdmin,
    users,
    movies,
    tmdbSettings,
    selectedProfileId,
    closeProfilePage,
    openMoviePage,
    saveProfile,
    showToast,
    setAuthOpen,
    setSettingsState
  } = useApp();

  const [editing, setEditing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ displayName: "", email: "", photoURL: "" });
  const [ratedSort, setRatedSort] = useState("rating-desc");
  const [ratingBucket, setRatingBucket] = useState("all");
  const [genreFilter, setGenreFilter] = useState("all");
  const [proposedStatus, setProposedStatus] = useState("all");

  useEffect(() => {
    setEditing(false);
    setRatedSort("rating-desc");
    setRatingBucket("all");
    setGenreFilter("all");
    setProposedStatus("all");
  }, [selectedProfileId]);

  const targetUid = selectedProfileId === "me" ? currentUser?.uid || "" : selectedProfileId || "";
  const matchedUser = targetUid ? users.find((u) => u.id === targetUid) || null : null;
  const isOwnProfile = Boolean(currentUser && targetUid === currentUser.uid);
  const profileUser = matchedUser || (isOwnProfile ? currentUser : null);

  const { ratedMovies, proposedMovies, averageScore, topGenre } = useMemo(() => {
    if (!targetUid) {
      return {
        ratedMovies: [],
        proposedMovies: [],
        averageScore: 0,
        topGenre: ""
      };
    }

    const rated = [];
    const proposed = [];

    for (const movie of movies) {
      if (movie.createdBy === targetUid) {
        proposed.push(movie);
      }
      const userRating = movie.userRatings?.[targetUid];
      if (movie.status !== "planned" && userRating && Number(userRating.value) > 0) {
        const val = Number(userRating.value);
        rated.push({ movie, rating: val, ratedAt: userRating.updatedAt || movie.watchedOn || "" });
      }
    }

    rated.sort((a, b) => b.rating - a.rating || String(b.movie.watchedOn || "").localeCompare(String(a.movie.watchedOn || "")));
    proposed.sort((a, b) => String(b.watchedOn || "").localeCompare(String(a.watchedOn || "")));

    const avg = rated.length ? rated.reduce((sum, item) => sum + item.rating, 0) / rated.length : 0;

    return {
      ratedMovies: rated,
      proposedMovies: proposed,
      averageScore: avg,
      topGenre: getTopGenre(rated, proposed)
    };
  }, [movies, targetUid]);

  const availableGenres = useMemo(() => {
    const set = new Set();
    for (const { movie } of ratedMovies) {
      if (!movie?.genre) continue;
      for (const raw of movie.genre.split(",")) {
        const g = raw.trim();
        if (g) set.add(g);
      }
    }
    return [...set].sort((a, b) => a.localeCompare(b, "ru"));
  }, [ratedMovies]);

  const filteredRatedMovies = useMemo(() => {
    return ratedMovies
      .filter(({ movie, rating }) => {
        if (ratingBucket === "gold" && rating < 9) return false;
        if (ratingBucket === "green" && (rating < 7 || rating >= 9)) return false;
        if (ratingBucket === "mid" && (rating < 5 || rating >= 7)) return false;
        if (ratingBucket === "low" && rating >= 5) return false;
        if (genreFilter !== "all") {
          const genres = String(movie.genre || "")
            .split(",")
            .map((g) => g.trim().toLowerCase());
          if (!genres.includes(genreFilter.toLowerCase())) return false;
        }
        return true;
      })
      .slice()
      .sort((a, b) => {
        switch (ratedSort) {
          case "rating-asc":
            return a.rating - b.rating || String(b.movie.watchedOn || "").localeCompare(String(a.movie.watchedOn || ""));
          case "watched-desc":
            return String(b.movie.watchedOn || "").localeCompare(String(a.movie.watchedOn || ""));
          case "year-desc":
            return Number(b.movie.year || 0) - Number(a.movie.year || 0);
          case "title-asc":
            return String(a.movie.title || "").localeCompare(String(b.movie.title || ""), "ru");
          case "rating-desc":
          default:
            return b.rating - a.rating || String(b.movie.watchedOn || "").localeCompare(String(a.movie.watchedOn || ""));
        }
      });
  }, [ratedMovies, ratingBucket, genreFilter, ratedSort]);

  const filteredProposedMovies = useMemo(() => {
    if (proposedStatus === "all") return proposedMovies;
    return proposedMovies.filter((m) =>
      proposedStatus === "planned" ? m.status === "planned" : m.status !== "planned"
    );
  }, [proposedMovies, proposedStatus]);

  if (!currentUser || !profileUser) {
    const needsAuth = !currentUser;
    return (
      <main className="board profile-board">
        <div className="profile-page-wrap">
          <div className="empty-state movie-not-found">
            <h3>{needsAuth ? "Войдите в аккаунт" : "Профиль не найден"}</h3>
            <p>
              {needsAuth
                ? "Просмотр профилей участников доступен только после авторизации."
                : "Возможно, пользователь ещё не загружен или ссылка устарела."}
            </p>
            {needsAuth ? (
              <button className="button button-primary" type="button" onClick={() => setAuthOpen(true)}>
                Войти
              </button>
            ) : (
              <button className="button button-primary" type="button" onClick={closeProfilePage}>
                Вернуться к коллекции
              </button>
            )}
          </div>
        </div>
      </main>
    );
  }

  const displayName = getUserLabel(profileUser);
  const roleLabel = profileUser.roleView === "admin" || (isOwnProfile && isAdmin) ? "Администратор" : "Участник клуба";
  const showEmail = Boolean((isOwnProfile || isAdmin) && profileUser.email);
  const createdLabel = isOwnProfile && currentUser?.metadata?.creationTime
    ? formatAccountCreationDate(currentUser.metadata.creationTime)
    : "";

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

  const bestMovieWithPoster =
    ratedMovies.find((item) => item.movie?.poster)?.movie ||
    proposedMovies.find((m) => m?.poster) ||
    null;
  const heroBackdropUrl = bestMovieWithPoster
    ? resolveTmdbPosterUrl(bestMovieWithPoster.poster, tmdbSettings)
    : (profileUser?.photoURL || "");

  return (
    <main className="board profile-board profile-board-bleed">
      <div className="profile-page-wrap">
        <section className="profile-hero-bleed">
          {heroBackdropUrl ? (
            <div
              className="profile-hero-backdrop"
              style={{ backgroundImage: `url("${heroBackdropUrl.replace(/"/g, '\\"')}")` }}
              aria-hidden="true"
            />
          ) : null}
          <div className="profile-hero-ambient" aria-hidden="true" />
          <div className="profile-hero-scrim" aria-hidden="true" />

          <div className="profile-hero-inner">
            {editing && isOwnProfile ? (
          <form className="profile-hero profile-hero-edit" onSubmit={handleProfileSubmit}>
            <div className="profile-edit-avatar-col">
              <UserAvatar
                user={{ ...profileUser, photoURL: form.photoURL }}
                size="xl"
                className="profile-hero-avatar"
              />
              <div className="profile-edit-avatar-actions">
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

            <div className="profile-edit-fields">
              <div className="movie-inline-fields-grid">
                <label className="movie-inline-field">
                  <span>Полное имя</span>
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
                    autoComplete="email"
                    required
                    disabled={isAdmin}
                    value={form.email}
                    onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                  />
                </label>
                <label className="movie-inline-field">
                  <span>Ссылка на аватар</span>
                  <input
                    type="url"
                    className="movie-inline-input"
                    placeholder="https://..."
                    value={form.photoURL}
                    onChange={(e) => setForm((p) => ({ ...p, photoURL: e.target.value }))}
                  />
                </label>
              </div>

              <div className="movie-hero-actions">
                <button
                  className="movie-action-pill movie-action-pill-primary"
                  type="submit"
                  disabled={submitting}
                >
                  <Check size={15} aria-hidden="true" />
                  <span>{submitting ? "Сохранение..." : "Сохранить"}</span>
                </button>
                <button
                  className="movie-action-pill"
                  type="button"
                  disabled={submitting}
                  onClick={() => setEditing(false)}
                >
                  <X size={15} aria-hidden="true" />
                  <span>Отмена</span>
                </button>
              </div>
            </div>
          </form>
        ) : (
          <section className="profile-hero">
            <UserAvatar user={profileUser} size="xl" className="profile-hero-avatar" />
            <div className="profile-hero-info">
              <div className="profile-hero-title-row">
                <h1 className="profile-hero-name">{displayName}</h1>
                <span className="profile-role-badge">{roleLabel}</span>
              </div>
              {showEmail ? <p className="profile-hero-email">{profileUser.email}</p> : null}
              {createdLabel ? (
                <div className="profile-hero-meta">
                  <Calendar size={14} aria-hidden="true" />
                  <span>В клубе с {createdLabel}</span>
                </div>
              ) : null}
            </div>
            {isOwnProfile ? (
              <div className="profile-hero-actions">
                <button
                  className="movie-action-pill"
                  type="button"
                  onClick={startEditing}
                >
                  <Pencil size={14} aria-hidden="true" />
                  <span>Редактировать профиль</span>
                </button>
                <button
                  className="movie-action-pill"
                  type="button"
                  onClick={() => setSettingsState({ open: true, section: "account" })}
                >
                  <Settings size={14} aria-hidden="true" />
                  <span>Настройки</span>
                </button>
              </div>
            ) : null}
          </section>
        )}
          </div>
        </section>

        <div className="profile-body-wrap">
        <div className="profile-stats-section">
          <h2 className="profile-mobile-section-title">Статистика</h2>
          <section className="profile-stats-grid" aria-label="Статистика профиля">
            <div className="profile-stat-card">
              <span className="profile-stat-label">Оценено фильмов</span>
              <strong className="profile-stat-value">{ratedMovies.length}</strong>
            </div>
            <div className="profile-stat-card">
              <span className="profile-stat-label">Средняя оценка</span>
              <strong className={`profile-stat-value ${ratedMovies.length ? getRatingToneClass(averageScore) : ""}`}>
                {ratedMovies.length ? averageScore.toFixed(1) : "—"}
              </strong>
            </div>
            <div className="profile-stat-card">
              <span className="profile-stat-label">Предложено фильмов</span>
              <strong className="profile-stat-value">{proposedMovies.length}</strong>
            </div>
            <div className="profile-stat-card">
              <span className="profile-stat-label">Любимый жанр</span>
              <strong className="profile-stat-value profile-stat-genre">
                {topGenre || "—"}
              </strong>
            </div>
          </section>
        </div>

        {isOwnProfile && !editing ? (
          <div className="profile-mobile-actions">
            <div className="settings-mobile-group">
              <button
                type="button"
                className="settings-mobile-row"
                onClick={startEditing}
              >
                <Pencil size={19} className="settings-mobile-row-icon" aria-hidden="true" />
                <div className="settings-mobile-row-copy">
                  <strong>Редактировать профиль</strong>
                  <span>Имя, аватар и почта</span>
                </div>
                <ChevronRight size={18} className="settings-mobile-chevron" aria-hidden="true" />
              </button>
              <button
                type="button"
                className="settings-mobile-row"
                onClick={() => setSettingsState({ open: true, section: "account" })}
              >
                <Settings size={19} className="settings-mobile-row-icon" aria-hidden="true" />
                <div className="settings-mobile-row-copy">
                  <strong>Настройки</strong>
                  <span>Тема, аккаунт и управление</span>
                </div>
                <ChevronRight size={18} className="settings-mobile-chevron" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : null}

        <section className="profile-section">
          <div className="profile-section-head">
            <div className="movie-section-head">
              <h2 className="movie-section-title">Оценённые фильмы</h2>
              <span className="movie-section-count">
                {filteredRatedMovies.length !== ratedMovies.length
                  ? `${filteredRatedMovies.length} из ${ratedMovies.length}`
                  : ratedMovies.length}
              </span>
            </div>
            {ratedMovies.length > 0 ? (
              <div className="profile-filters-bar">
                <select
                  className="profile-filter-select"
                  aria-label="Сортировка оценённых фильмов"
                  value={ratedSort}
                  onChange={(e) => setRatedSort(e.target.value)}
                >
                  <option value="rating-desc">По оценке ↓</option>
                  <option value="rating-asc">По оценке ↑</option>
                  <option value="watched-desc">Сначала новые</option>
                  <option value="year-desc">По году выхода</option>
                  <option value="title-asc">По названию</option>
                </select>
                <select
                  className="profile-filter-select"
                  aria-label="Фильтр по оценке"
                  value={ratingBucket}
                  onChange={(e) => setRatingBucket(e.target.value)}
                >
                  <option value="all">Все оценки</option>
                  <option value="gold">9+ (Золотые)</option>
                  <option value="green">7 – 8.9</option>
                  <option value="mid">5 – 6.9</option>
                  <option value="low">Ниже 5</option>
                </select>
                {availableGenres.length > 0 ? (
                  <select
                    className="profile-filter-select"
                    aria-label="Фильтр по жанру"
                    value={genreFilter}
                    onChange={(e) => setGenreFilter(e.target.value)}
                  >
                    <option value="all">Все жанры</option>
                    {availableGenres.map((genre) => (
                      <option key={genre} value={genre}>
                        {genre}
                      </option>
                    ))}
                  </select>
                ) : null}
                {(ratingBucket !== "all" || genreFilter !== "all" || ratedSort !== "rating-desc") ? (
                  <button
                    type="button"
                    className="profile-filter-reset"
                    onClick={() => {
                      setRatedSort("rating-desc");
                      setRatingBucket("all");
                      setGenreFilter("all");
                    }}
                  >
                    Сбросить
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
          {!ratedMovies.length ? (
            <p className="panel-hint">Пользователь ещё не оценил ни одного фильма.</p>
          ) : !filteredRatedMovies.length ? (
            <p className="panel-hint">Нет фильмов по выбранным фильтрам.</p>
          ) : (
            <div className="profile-movies-grid">
              {filteredRatedMovies.map(({ movie, rating }) => (
                <ProfileMovieTile
                  key={movie.id}
                  movie={movie}
                  badgeText={rating.toFixed(1)}
                  ratingValue={rating}
                  tmdbSettings={tmdbSettings}
                  onOpen={openMoviePage}
                />
              ))}
            </div>
          )}
        </section>

        <section className="profile-section">
          <div className="profile-section-head">
            <div className="movie-section-head">
              <h2 className="movie-section-title">Предложенные фильмы</h2>
              <span className="movie-section-count">
                {filteredProposedMovies.length !== proposedMovies.length
                  ? `${filteredProposedMovies.length} из ${proposedMovies.length}`
                  : proposedMovies.length}
              </span>
            </div>
            {proposedMovies.length > 0 ? (
              <div className="profile-status-pills" role="tablist" aria-label="Статус предложенных фильмов">
                {[
                  { id: "all", label: "Все" },
                  { id: "watched", label: "Просмотренные" },
                  { id: "planned", label: "К просмотру" }
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    role="tab"
                    aria-selected={proposedStatus === opt.id}
                    className={`profile-status-pill${proposedStatus === opt.id ? " is-active" : ""}`}
                    onClick={() => setProposedStatus(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          {!proposedMovies.length ? (
            <p className="panel-hint">Пользователь пока не предлагал фильмы.</p>
          ) : !filteredProposedMovies.length ? (
            <p className="panel-hint">Нет фильмов с таким статусом.</p>
          ) : (
            <div className="profile-movies-grid">
              {filteredProposedMovies.map((movie) => {
                const isPlanned = movie.status === "planned";
                const avg = isPlanned ? 0 : getAverageRating(movie);
                return (
                  <ProfileMovieTile
                    key={movie.id}
                    movie={movie}
                    badgeText={isPlanned ? "К просмотру" : avg > 0 ? avg.toFixed(1) : ""}
                    ratingValue={!isPlanned && avg > 0 ? avg : 0}
                    tmdbSettings={tmdbSettings}
                    onOpen={openMoviePage}
                  />
                );
              })}
            </div>
          )}
        </section>
        </div>
      </div>
    </main>
  );
}

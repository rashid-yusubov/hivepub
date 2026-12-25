import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, Check, ExternalLink, Film, MessageSquare, MoreVertical, Pencil, Play, RefreshCw, Star, Trash2, Upload, X } from "lucide-react";
import { useApp } from "../context/AppContext";
import { fetchTmdbMoviePageExtras, resolveTmdbPosterUrl, searchTmdbMovies } from "../lib/tmdb";
import {
  clampRating,
  formatDate,
  formatRuntime,
  getAverageRating,
  getRatingToneClass,
  getTodayInputValue,
  getUserLabel,
  readImageFileAsDataUrl
} from "../lib/utils";
import { TrailerDialog } from "./TrailerDialog";
import { ListStatusMenu } from "./ListStatusMenu";
import { CastCard } from "./movie/CastCard";
import { MovieRatingsSection } from "./movie/MovieRatingsSection";
import { MovieReviewsSection } from "./movie/MovieReviewsSection";
import { UserAvatar } from "./UserAvatar";
import { UserHoverCard } from "./UserHoverCard";

export function MoviePage() {
  const {
    currentUser,
    isAdmin,
    users,
    movies,
    tmdbSettings,
    setTmdbSettings,
    selectedMovieId,
    closeMoviePage,
    setRatingMovieId,
    setAuthOpen,
    saveMovie,
    deleteMovie,
    deleteRating,
    saveReview,
    deleteReview,
    markMovieWatched,
    refreshMovieFromTmdb,
    showToast
  } = useApp();

  const movie = movies.find((m) => m.id === selectedMovieId) || null;
  const [posterFailed, setPosterFailed] = useState(false);
  const [extras, setExtras] = useState(null);
  const [trailerOpen, setTrailerOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [synopsisExpanded, setSynopsisExpanded] = useState(false);
  const [showAllCast, setShowAllCast] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    title: "",
    originalTitle: "",
    tmdbId: "",
    year: "",
    watchedOn: getTodayInputValue(),
    genre: "",
    director: "",
    runtime: "",
    status: "watched",
    createdBy: "",
    poster: "",
    notes: ""
  });
  const [ratingsInput, setRatingsInput] = useState({});

  const startEditing = () => {
    if (!movie || !isAdmin) return;
    setForm({
      title: movie.title || "",
      originalTitle: movie.originalTitle || "",
      tmdbId: movie.tmdbId || "",
      year: movie.year || "",
      watchedOn: movie.watchedOn || getTodayInputValue(),
      genre: movie.genre || "",
      director: movie.director || "",
      runtime: movie.runtime || "",
      status: movie.status === "planned" ? "planned" : "watched",
      createdBy: movie.createdBy || "",
      poster: movie.poster || "",
      notes: movie.notes || ""
    });
    const initialRatings = {};
    users.forEach((u) => {
      const val = movie.userRatings?.[u.id]?.value;
      initialRatings[u.id] = val ? String(val) : "";
    });
    setRatingsInput(initialRatings);
    setPosterFailed(false);
    setEditing(true);
  };

  const handlePosterFileChange = async (e) => {
    const file = e.currentTarget.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readImageFileAsDataUrl(file, { maxWidth: 800, maxHeight: 1200, quality: 0.85 });
      setPosterFailed(false);
      setForm((prev) => ({ ...prev, poster: dataUrl }));
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Не удалось прочитать файл.", "error", "movieEdit");
    }
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!movie || !isAdmin) return;

    const ratingsMap = new Map();
    if (form.status !== "planned") {
      for (const user of users) {
        const raw = String(ratingsInput[user.id] || "").trim();
        if (!raw) continue;
        const normalized = clampRating(raw);
        if (!normalized) {
          showToast(`У оценки пользователя ${getUserLabel(user)} должен быть шаг 0.5 (от 0.5 до 10).`, "error", "rating");
          return;
        }
        ratingsMap.set(user.id, {
          userId: user.id,
          userEmail: user.email,
          userLabel: getUserLabel(user),
          value: normalized
        });
      }
    }

    setSubmitting(true);
    try {
      const ok = await saveMovie({
        mode: "edit",
        movieId: movie.id,
        data: form,
        ratingsMap
      });
      if (ok) setEditing(false);
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    setPosterFailed(false);
    setExtras(null);
    setMobileMenuOpen(false);
    setSynopsisExpanded(false);
    setTrailerOpen(false);
    setShowAllCast(false);
    setEditing(false);

    if (!movie || !tmdbSettings?.tmdbToken) return undefined;

    let cancelled = false;
    const onProxy = (usedProxy) => setTmdbSettings((prev) => ({ ...prev, tmdbLastProxyUsed: usedProxy }));

    (async () => {
      try {
        let targetTmdbId = movie.tmdbId;
        if (!targetTmdbId && movie.title) {
          const results = await searchTmdbMovies(movie.title, tmdbSettings, onProxy);
          if (cancelled || !results.length) return;
          const exactYear = movie.year ? results.find((r) => r.year === String(movie.year)) : null;
          targetTmdbId = String((exactYear || results[0]).id || "");
        }
        if (!targetTmdbId || cancelled) return;
        const data = await fetchTmdbMoviePageExtras(targetTmdbId, tmdbSettings, onProxy);
        if (!cancelled && data) setExtras(data);
      } catch {
        // Ignore non-critical TMDB extras errors
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [movie?.id, movie?.tmdbId, movie?.title, movie?.year, tmdbSettings?.tmdbToken, tmdbSettings?.tmdbLanguage, setTmdbSettings]);

  useEffect(() => {
    if (!movie) return undefined;
    const handleKeyDown = (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      if (event.code === "Escape") {
        if (trailerOpen) {
          event.preventDefault();
          event.stopPropagation();
          setTrailerOpen(false);
          return;
        }
        if (editing) {
          event.preventDefault();
          event.stopPropagation();
          setEditing(false);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [movie, editing, trailerOpen]);

  if (!movie) {
    return (
      <main className="board movie-board">
        <div className="movie-page-wrap">
          <button className="movie-back-pill" type="button" onClick={closeMoviePage}>
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Назад к списку</span>
          </button>
          <div className="empty-state movie-not-found">
            <h3>Фильм не найден</h3>
            <p>Возможно, он был удалён или ссылка устарела.</p>
            <button className="button button-primary" type="button" onClick={closeMoviePage}>
              Вернуться к коллекции
            </button>
          </div>
        </div>
      </main>
    );
  }

  const planned = movie.status === "planned";
  const proposerUser = movie.createdBy ? users.find((u) => u.id === movie.createdBy) : null;
  const proposerLabel = proposerUser ? getUserLabel(proposerUser) : movie.createdByLabel;
  const canDeletePlannedOwn = Boolean(planned && currentUser && movie.createdBy === currentUser.uid);

  const activePosterRaw = editing ? form.poster : movie.poster;
  const posterUrl = activePosterRaw ? resolveTmdbPosterUrl(activePosterRaw, tmdbSettings) : "";
  const average = getAverageRating(movie);
  const currentUserRating = currentUser ? movie.userRatings?.[currentUser.uid]?.value : null;
  const ratingEntries = Object.entries(movie.userRatings || {}).sort(
    ([, a], [, b]) => Number(b?.value || 0) - Number(a?.value || 0)
  );
  const runtimeLabel = formatRuntime(movie.runtime);
  const metaParts = [
    planned ? "К просмотру" : "Фильм",
    movie.genre || null,
    movie.year || null,
    runtimeLabel || null
  ].filter(Boolean);

  const directorCards = extras?.directors?.length
    ? extras.directors.map((d) => ({ ...d, role: "Режиссёр" }))
    : (movie.director
        ? movie.director
            .split(",")
            .map((name) => name.trim())
            .filter(Boolean)
            .map((name) => ({ id: `dir-${name}`, name, profile: "", role: "Режиссёр" }))
        : []);

  const castCards = (extras?.cast || []).map((actor) => ({
    id: actor.id || actor.name,
    name: actor.name,
    profile: actor.profile,
    role: actor.character || ""
  }));

  const WrapperTag = editing ? "form" : "article";

  const reviewCount = Object.keys(movie.userReviews || {}).length;
  const hasMobileMenu = Boolean(isAdmin || canDeletePlannedOwn || movie.tmdbId);

  return (
    <main className="board movie-board">
      <WrapperTag
        className={`movie-page${editing ? " is-editing" : ""}`}
        onSubmit={editing ? handleEditSubmit : undefined}
      >
        <div className="movie-hero-bleed">
          {(extras?.backdrop || (posterUrl && !posterFailed)) ? (
            <div
              className="movie-hero-backdrop"
              style={{ backgroundImage: `url("${(extras?.backdrop || posterUrl).replace(/"/g, '\\"')}")` }}
              aria-hidden="true"
            />
          ) : null}
          <div className="movie-hero-ambient" aria-hidden="true" />
          <div className="movie-hero-scrim" aria-hidden="true" />

          {!editing ? (
            <div className="movie-mobile-top-nav">
              <button
                type="button"
                className="movie-mobile-circle-btn"
                aria-label="Назад"
                onClick={closeMoviePage}
              >
                <ArrowLeft size={20} aria-hidden="true" />
              </button>
              {hasMobileMenu ? (
                <button
                  type="button"
                  className="movie-mobile-circle-btn"
                  aria-label="Действия"
                  onClick={() => setMobileMenuOpen(true)}
                >
                  <MoreVertical size={20} aria-hidden="true" />
                </button>
              ) : null}
            </div>
          ) : null}

          <div className="movie-page-wrap movie-hero-content">
            <div className="movie-hero-grid">
              <div className="movie-hero-poster-col">
                <div className={`poster-slot movie-hero-poster${!posterUrl || posterFailed ? " poster-placeholder" : ""}`}>
                  {posterUrl && !posterFailed ? (
                    <img
                      src={posterUrl}
                      alt={`Постер: ${movie.title}`}
                      onError={() => setPosterFailed(true)}
                    />
                  ) : (
                    <Film size={44} aria-hidden="true" />
                  )}
                </div>

                {editing ? (
                  <div className="movie-inline-poster-controls">
                    <label className="movie-inline-upload-btn">
                      <Upload size={13} aria-hidden="true" />
                      <span>Загрузить фото</span>
                      <input type="file" accept="image/*" hidden onChange={handlePosterFileChange} />
                    </label>
                    <input
                      type="url"
                      className="movie-inline-input movie-inline-poster-url"
                      placeholder="Ссылка на постер..."
                      value={form.poster}
                      onChange={(e) => {
                        setPosterFailed(false);
                        setForm((p) => ({ ...p, poster: e.target.value }));
                      }}
                    />
                  </div>
                ) : null}
              </div>

              {editing ? (
                <div className="movie-hero-info movie-inline-edit-info">
                  <input
                    type="text"
                    className="movie-inline-title-input"
                    maxLength={80}
                    required
                    placeholder="Название фильма"
                    value={form.title}
                    onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  />

                  <div className="movie-inline-fields-grid">
                    <label className="movie-inline-field">
                      <span>Статус</span>
                      <select
                        className="movie-inline-input"
                        value={form.status}
                        onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                      >
                        <option value="watched">Просмотрен</option>
                        <option value="planned">К просмотру</option>
                      </select>
                    </label>
                    <label className="movie-inline-field">
                      <span>Год</span>
                      <input
                        type="text"
                        className="movie-inline-input"
                        maxLength={4}
                        placeholder="2024"
                        value={form.year}
                        onChange={(e) => setForm((p) => ({ ...p, year: e.target.value }))}
                      />
                    </label>
                    <label className="movie-inline-field">
                      <span>Длительность (мин)</span>
                      <input
                        type="text"
                        className="movie-inline-input"
                        maxLength={3}
                        placeholder="120"
                        value={form.runtime}
                        onChange={(e) => setForm((p) => ({ ...p, runtime: e.target.value }))}
                      />
                    </label>
                    <label className="movie-inline-field">
                      <span>Жанр</span>
                      <input
                        type="text"
                        className="movie-inline-input"
                        maxLength={60}
                        placeholder="драма, триллер"
                        value={form.genre}
                        onChange={(e) => setForm((p) => ({ ...p, genre: e.target.value }))}
                      />
                    </label>
                    <label className="movie-inline-field">
                      <span>Режиссёр</span>
                      <input
                        type="text"
                        className="movie-inline-input"
                        maxLength={80}
                        placeholder="Кристофер Нолан"
                        value={form.director}
                        onChange={(e) => setForm((p) => ({ ...p, director: e.target.value }))}
                      />
                    </label>
                    {form.status !== "planned" ? (
                      <label className="movie-inline-field">
                        <span>Дата просмотра</span>
                        <input
                          type="date"
                          className="movie-inline-input"
                          value={form.watchedOn}
                          onChange={(e) => setForm((p) => ({ ...p, watchedOn: e.target.value }))}
                        />
                      </label>
                    ) : null}
                    <label className="movie-inline-field">
                      <span>Кто предложил</span>
                      <select
                        className="movie-inline-input"
                        value={form.createdBy}
                        onChange={(e) => setForm((p) => ({ ...p, createdBy: e.target.value }))}
                      >
                        <option value="">Не указано</option>
                        {users.map((u) => (
                          <option key={u.id} value={u.id}>
                            {getUserLabel(u)}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label className="movie-inline-field">
                    <span>Описание</span>
                    <textarea
                      className="movie-inline-input movie-inline-textarea"
                      rows={3}
                      maxLength={800}
                      placeholder="Краткое описание фильма..."
                      value={form.notes}
                      onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                    />
                  </label>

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
              ) : (
                <div className="movie-hero-info">
                  <h1 className="movie-hero-title">{movie.title}</h1>
                  {movie.originalTitle && movie.originalTitle !== movie.title ? (
                    <p className="movie-mobile-subtitle">{movie.originalTitle}</p>
                  ) : null}

                  <div className="movie-hero-meta-row">
                    <span className="movie-hero-meta-text">{metaParts.join(" • ")}</span>
                  </div>

                  {movie.notes ? <p className="movie-hero-synopsis">{movie.notes}</p> : null}

                  <div className="movie-mobile-summary">
                    <div className="movie-mobile-stats">
                      <div className="movie-mobile-stat">
                        <strong>{!planned && average > 0 ? `${average.toFixed(1)} ★` : "—"}</strong>
                        <span>{planned ? "в планах" : `${ratingEntries.length} оценок`}</span>
                      </div>
                      <div className="movie-mobile-stat">
                        <strong>{runtimeLabel || "—"}</strong>
                        <span>длительность</span>
                      </div>
                      <div className="movie-mobile-stat">
                        <strong>{movie.year || "—"}</strong>
                        <span>{movie.genre ? movie.genre.split(",")[0].trim() : "фильм"}</span>
                      </div>
                    </div>

                    {planned && isAdmin ? (
                      <button
                        type="button"
                        className="movie-mobile-primary-cta"
                        onClick={() => void markMovieWatched(movie.id)}
                      >
                        <Check size={17} aria-hidden="true" />
                        <span>Отметить просмотренным</span>
                      </button>
                    ) : extras?.trailer ? (
                      <button
                        type="button"
                        className="movie-mobile-primary-cta"
                        onClick={() => setTrailerOpen(true)}
                      >
                        <Play size={16} fill="currentColor" aria-hidden="true" />
                        <span>Смотреть трейлер</span>
                      </button>
                    ) : !planned ? (
                      <button
                        type="button"
                        className="movie-mobile-primary-cta"
                        onClick={() => {
                          if (!currentUser) setAuthOpen(true);
                          else setRatingMovieId(movie.id);
                        }}
                      >
                        <Star size={16} fill="currentColor" aria-hidden="true" />
                        <span>
                          {currentUserRating
                            ? `Моя оценка: ${Number(currentUserRating).toFixed(1)}`
                            : "Оценить фильм"}
                        </span>
                      </button>
                    ) : null}

                    <div className="movie-mobile-tiles">
                      <ListStatusMenu
                        clubMovie={movie}
                        variant="pill"
                        className="movie-mobile-tile movie-mobile-list-tile"
                      />
                      {!planned ? (
                        <button
                          type="button"
                          className="movie-mobile-tile"
                          onClick={() => {
                            if (!currentUser) setAuthOpen(true);
                            else setRatingMovieId(movie.id);
                          }}
                        >
                          <Star size={19} fill={currentUserRating ? "currentColor" : "none"} aria-hidden="true" />
                          <span>{currentUserRating ? Number(currentUserRating).toFixed(1) : "Оценить"}</span>
                        </button>
                      ) : null}
                      {extras?.trailer ? (
                        <button
                          type="button"
                          className="movie-mobile-tile"
                          onClick={() => setTrailerOpen(true)}
                        >
                          <Play size={19} aria-hidden="true" />
                          <span>Трейлер</span>
                        </button>
                      ) : null}
                      <button
                        type="button"
                        className="movie-mobile-tile"
                        onClick={() => {
                          document.querySelector(".movie-reviews-section")?.scrollIntoView({ behavior: "smooth" });
                        }}
                      >
                        <MessageSquare size={19} aria-hidden="true" />
                        <span>{reviewCount > 0 ? `${reviewCount}` : "Комментарии"}</span>
                      </button>
                      {movie.tmdbId ? (
                        <a
                          className="movie-mobile-tile"
                          href={`https://www.themoviedb.org/movie/${encodeURIComponent(movie.tmdbId)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <ExternalLink size={19} aria-hidden="true" />
                          <span>TMDB</span>
                        </a>
                      ) : null}
                    </div>

                    {movie.notes ? (
                      <div className="movie-mobile-synopsis-wrap">
                        <p className={`movie-mobile-synopsis${synopsisExpanded ? " is-expanded" : ""}`}>
                          {movie.notes}
                        </p>
                        {movie.notes.length > 130 ? (
                          <button
                            type="button"
                            className="movie-mobile-more-btn"
                            onClick={() => setSynopsisExpanded((v) => !v)}
                          >
                            {synopsisExpanded ? "свернуть" : "ещё"}
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>

                  <div className="movie-hero-actions">
                    <ListStatusMenu clubMovie={movie} variant="pill" />
                    {planned && isAdmin ? (
                      <button
                        className="movie-action-pill movie-action-pill-primary"
                        type="button"
                        onClick={() => void markMovieWatched(movie.id)}
                      >
                        <Check size={15} aria-hidden="true" />
                        <span>Отметить просмотренным</span>
                      </button>
                    ) : null}
                    {extras?.trailer ? (
                      <button
                        className="movie-action-pill"
                        type="button"
                        onClick={() => setTrailerOpen(true)}
                      >
                        <Play size={14} fill="currentColor" aria-hidden="true" />
                        <span>Трейлер</span>
                      </button>
                    ) : null}
                    {isAdmin ? (
                      <>
                        <button
                          className="movie-action-pill"
                          type="button"
                          onClick={startEditing}
                        >
                          <Pencil size={14} aria-hidden="true" />
                          <span>Редактировать</span>
                        </button>
                        <button
                          className="movie-action-pill"
                          type="button"
                          disabled={refreshing}
                          onClick={async () => {
                            setRefreshing(true);
                            try {
                              await refreshMovieFromTmdb(movie.id);
                            } finally {
                              setRefreshing(false);
                            }
                          }}
                        >
                          <RefreshCw size={14} className={refreshing ? "spin-icon" : undefined} aria-hidden="true" />
                          <span>{refreshing ? "Обновление..." : "Обновить"}</span>
                        </button>
                      </>
                    ) : null}
                    {movie.tmdbId ? (
                      <a
                        className="movie-action-pill"
                        href={`https://www.themoviedb.org/movie/${encodeURIComponent(movie.tmdbId)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <span>TMDB</span>
                        <ExternalLink size={14} aria-hidden="true" />
                      </a>
                    ) : null}
                    {isAdmin || canDeletePlannedOwn ? (
                      <button
                        className="movie-action-pill"
                        type="button"
                        onClick={() => void deleteMovie(movie.id)}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                        <span>Удалить</span>
                      </button>
                    ) : null}
                  </div>

                  <div className="movie-hero-credits">
                    {!planned && movie.watchedOn ? (
                      <span>
                        Просмотрено: <strong>{formatDate(movie.watchedOn)}</strong>
                      </span>
                    ) : null}
                    {proposerLabel ? (
                      <span>
                        Предложил:{" "}
                        {currentUser && movie.createdBy ? (
                          <UserHoverCard userId={movie.createdBy} user={proposerUser} fallbackLabel={proposerLabel}>
                            <button type="button" className="movie-credit-link">
                              {proposerLabel}
                            </button>
                          </UserHoverCard>
                        ) : (
                          <strong>{currentUser ? proposerLabel : "Участник клуба"}</strong>
                        )}
                      </span>
                    ) : null}
                  </div>
                </div>
              )}

              <div className="movie-hero-side">
                {planned ? (
                  <div className="planned-pill">К просмотру</div>
                ) : (
                  <>
                    <div className="movie-hero-avg-card">
                      <div className={`score-pill movie-hero-avg-pill ${getRatingToneClass(average)}`}>{average.toFixed(1)}</div>
                      <span className="movie-hero-avg-label">Средняя оценка</span>
                      <span className="movie-hero-avg-count">Оценок: {ratingEntries.length}</span>
                      <button
                        className="movie-action-pill movie-action-pill-primary movie-hero-rate-btn"
                        type="button"
                        onClick={() => {
                          if (!currentUser) setAuthOpen(true);
                          else setRatingMovieId(movie.id);
                        }}
                      >
                        <Star size={15} fill="currentColor" aria-hidden="true" />
                        <span>
                          {currentUserRating
                            ? `Изменить (${Number(currentUserRating).toFixed(1)})`
                            : "Оценить"}
                        </span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="movie-page-wrap movie-page-sections">
          {directorCards.length ? (
            <section className="movie-clean-section">
              <div className="movie-section-head">
                <h2 className="movie-section-title">{directorCards.length > 1 ? "Режиссёры" : "Режиссёр"}</h2>
                {directorCards.length > 1 ? (
                  <span className="movie-section-count">{directorCards.length}</span>
                ) : null}
              </div>
              <div className="movie-cast-grid">
                {directorCards.map((director) => (
                  <CastCard key={director.id} person={director} />
                ))}
              </div>
            </section>
          ) : null}

          {castCards.length ? (
            <section className="movie-clean-section">
              <div className="movie-section-head">
                <h2 className="movie-section-title">В ролях</h2>
                <span className="movie-section-count">{castCards.length}</span>
              </div>
              <div className="movie-cast-grid">
                {(showAllCast ? castCards : castCards.slice(0, 12)).map((actor) => (
                  <CastCard key={actor.id} person={actor} />
                ))}
              </div>
              {castCards.length > 12 ? (
                <div className="person-more-wrap">
                  <button
                    className="movie-action-pill"
                    type="button"
                    onClick={() => setShowAllCast((prev) => !prev)}
                  >
                    {showAllCast ? "Свернуть" : `Показать всех (${castCards.length})`}
                  </button>
                </div>
              ) : null}
            </section>
          ) : null}

          <MovieRatingsSection
            editing={editing}
            formStatus={form.status}
            planned={planned}
            users={users}
            ratingsInput={ratingsInput}
            setRatingsInput={setRatingsInput}
            ratingEntries={ratingEntries}
            currentUser={currentUser}
            isAdmin={isAdmin}
            movieId={movie.id}
            onDeleteRating={deleteRating}
          />

          <MovieReviewsSection
            movie={movie}
            users={users}
            currentUser={currentUser}
            isAdmin={isAdmin}
            editing={editing}
            onSaveReview={saveReview}
            onDeleteReview={deleteReview}
          />
        </div>
      </WrapperTag>

      <TrailerDialog
        open={trailerOpen}
        trailer={extras?.trailer}
        title={movie.title}
        onClose={() => setTrailerOpen(false)}
      />

      {mobileMenuOpen ? createPortal(
        <div className="settings-sheet-backdrop" onClick={() => setMobileMenuOpen(false)}>
          <div
            className="settings-sheet"
            role="dialog"
            aria-label="Действия с фильмом"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="settings-sheet-handle" aria-hidden="true" />
            <h3 className="settings-sheet-title">{movie.title}</h3>
            <div className="settings-mobile-group">
              {isAdmin ? (
                <>
                  <button
                    type="button"
                    className="settings-mobile-row"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      startEditing();
                    }}
                  >
                    <Pencil size={19} className="settings-mobile-row-icon" aria-hidden="true" />
                    <div className="settings-mobile-row-copy">
                      <strong>Редактировать</strong>
                    </div>
                  </button>
                  <button
                    type="button"
                    className="settings-mobile-row"
                    disabled={refreshing}
                    onClick={async () => {
                      setMobileMenuOpen(false);
                      setRefreshing(true);
                      try {
                        await refreshMovieFromTmdb(movie.id);
                      } finally {
                        setRefreshing(false);
                      }
                    }}
                  >
                    <RefreshCw size={19} className="settings-mobile-row-icon" aria-hidden="true" />
                    <div className="settings-mobile-row-copy">
                      <strong>Обновить из TMDB</strong>
                    </div>
                  </button>
                </>
              ) : null}
              {movie.tmdbId ? (
                <a
                  className="settings-mobile-row"
                  href={`https://www.themoviedb.org/movie/${encodeURIComponent(movie.tmdbId)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <ExternalLink size={19} className="settings-mobile-row-icon" aria-hidden="true" />
                  <div className="settings-mobile-row-copy">
                    <strong>Открыть на TMDB</strong>
                  </div>
                </a>
              ) : null}
              {isAdmin || canDeletePlannedOwn ? (
                <button
                  type="button"
                  className="settings-mobile-row movie-sheet-danger"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    void deleteMovie(movie.id);
                  }}
                >
                  <Trash2 size={19} className="settings-mobile-row-icon" aria-hidden="true" />
                  <div className="settings-mobile-row-copy">
                    <strong>Удалить фильм</strong>
                  </div>
                </button>
              ) : null}
            </div>
          </div>
        </div>,
        document.body
      ) : null}
    </main>
  );
}

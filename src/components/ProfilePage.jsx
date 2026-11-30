import { useEffect, useMemo, useState } from "react";
import { Calendar, Check, Film, Pencil, Star, Upload, X } from "lucide-react";
import { useApp } from "../context/AppContext";
import { resolveTmdbPosterUrl } from "../lib/tmdb";
import { formatAccountCreationDate, getAverageRating, getUserLabel, readImageFileAsDataUrl } from "../lib/utils";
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

function ProfileMovieTile({ movie, badgeText, badgeAccent = false, tmdbSettings, onOpen }) {
  const [posterFailed, setPosterFailed] = useState(false);
  const posterUrl = movie.poster ? resolveTmdbPosterUrl(movie.poster, tmdbSettings) : "";

  return (
    <button className="profile-movie-tile" type="button" onClick={() => onOpen(movie.id)}>
      <div className={`poster-slot profile-movie-poster${!posterUrl || posterFailed ? " poster-placeholder" : ""}`}>
        {posterUrl && !posterFailed ? (
          <img
            src={posterUrl}
            alt={`Постер: ${movie.title}`}
            loading="lazy"
            onError={() => setPosterFailed(true)}
          />
        ) : (
          <Film size={26} aria-hidden="true" />
        )}
        {badgeText ? (
          <span className={`profile-movie-badge${badgeAccent ? " is-accent" : ""}`}>
            {badgeAccent ? <Star size={11} fill="currentColor" aria-hidden="true" /> : null}
            <span>{badgeText}</span>
          </span>
        ) : null}
      </div>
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
    setAuthOpen
  } = useApp();

  const [editing, setEditing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ displayName: "", email: "", photoURL: "" });

  useEffect(() => {
    setEditing(false);
  }, [selectedProfileId]);

  const targetUid = selectedProfileId === "me" ? currentUser?.uid || "" : selectedProfileId || "";
  const matchedUser = targetUid ? users.find((u) => u.id === targetUid) || null : null;
  const isOwnProfile = Boolean(currentUser && targetUid === currentUser.uid);
  const profileUser = matchedUser || (isOwnProfile ? currentUser : null);

  const { ratedMovies, proposedMovies, averageScore, topGenre, distribution, maxDistCount } = useMemo(() => {
    if (!targetUid) {
      return {
        ratedMovies: [],
        proposedMovies: [],
        averageScore: 0,
        topGenre: "",
        distribution: Array.from({ length: 10 }, (_, idx) => ({ score: idx + 1, count: 0 })),
        maxDistCount: 0
      };
    }

    const rated = [];
    const proposed = [];
    const buckets = Array.from({ length: 10 }, (_, idx) => ({ score: idx + 1, count: 0 }));

    for (const movie of movies) {
      if (movie.createdBy === targetUid) {
        proposed.push(movie);
      }
      const userRating = movie.userRatings?.[targetUid];
      if (movie.status !== "planned" && userRating && Number(userRating.value) > 0) {
        const val = Number(userRating.value);
        rated.push({ movie, rating: val, ratedAt: userRating.updatedAt || movie.watchedOn || "" });
        const bucketIdx = Math.min(9, Math.max(0, Math.round(val) - 1));
        buckets[bucketIdx].count += 1;
      }
    }

    rated.sort((a, b) => b.rating - a.rating || String(b.movie.watchedOn || "").localeCompare(String(a.movie.watchedOn || "")));
    proposed.sort((a, b) => String(b.watchedOn || "").localeCompare(String(a.watchedOn || "")));

    const avg = rated.length ? rated.reduce((sum, item) => sum + item.rating, 0) / rated.length : 0;
    const maxCount = buckets.reduce((max, b) => Math.max(max, b.count), 0);

    return {
      ratedMovies: rated,
      proposedMovies: proposed,
      averageScore: avg,
      topGenre: getTopGenre(rated, proposed),
      distribution: buckets,
      maxDistCount: maxCount
    };
  }, [movies, targetUid]);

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

  return (
    <main className="board profile-board">
      <div className="profile-page-wrap">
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
              <button
                className="movie-action-pill profile-edit-btn"
                type="button"
                onClick={startEditing}
              >
                <Pencil size={14} aria-hidden="true" />
                <span>Редактировать профиль</span>
              </button>
            ) : null}
          </section>
        )}

        <section className="profile-stats-grid" aria-label="Статистика профиля">
          <div className="profile-stat-card">
            <span className="profile-stat-label">Оценено фильмов</span>
            <strong className="profile-stat-value">{ratedMovies.length}</strong>
          </div>
          <div className="profile-stat-card">
            <span className="profile-stat-label">Средняя оценка</span>
            <strong className="profile-stat-value profile-stat-accent">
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

        {ratedMovies.length > 0 ? (
          <section className="profile-section">
            <div className="movie-section-head">
              <h2 className="movie-section-title">Распределение оценок</h2>
              <span className="movie-section-count">Всего: {ratedMovies.length}</span>
            </div>
            <div className="profile-dist-card">
              <div className="profile-dist-bars">
                {distribution.map((item) => {
                  const pct = maxDistCount > 0 ? Math.round((item.count / maxDistCount) * 100) : 0;
                  return (
                    <div key={item.score} className="profile-dist-col" title={`${item.score}: ${item.count}`}>
                      <span className="profile-dist-count">{item.count > 0 ? item.count : ""}</span>
                      <div className="profile-dist-track">
                        <div
                          className={`profile-dist-fill${item.count === 0 ? " is-empty" : ""}`}
                          style={{ height: `${item.count > 0 ? Math.max(10, pct) : 4}%` }}
                        />
                      </div>
                      <span className="profile-dist-label">{item.score}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        ) : null}

        <section className="profile-section">
          <div className="movie-section-head">
            <h2 className="movie-section-title">Оценённые фильмы</h2>
            <span className="movie-section-count">{ratedMovies.length}</span>
          </div>
          {!ratedMovies.length ? (
            <p className="panel-hint">Пользователь ещё не оценил ни одного фильма.</p>
          ) : (
            <div className="profile-movies-grid">
              {ratedMovies.map(({ movie, rating }) => (
                <ProfileMovieTile
                  key={movie.id}
                  movie={movie}
                  badgeText={rating.toFixed(1)}
                  badgeAccent
                  tmdbSettings={tmdbSettings}
                  onOpen={openMoviePage}
                />
              ))}
            </div>
          )}
        </section>

        <section className="profile-section">
          <div className="movie-section-head">
            <h2 className="movie-section-title">Предложенные фильмы</h2>
            <span className="movie-section-count">{proposedMovies.length}</span>
          </div>
          {!proposedMovies.length ? (
            <p className="panel-hint">Пользователь пока не предлагал фильмы.</p>
          ) : (
            <div className="profile-movies-grid">
              {proposedMovies.map((movie) => {
                const isPlanned = movie.status === "planned";
                const avg = isPlanned ? 0 : getAverageRating(movie);
                return (
                  <ProfileMovieTile
                    key={movie.id}
                    movie={movie}
                    badgeText={isPlanned ? "К просмотру" : avg > 0 ? avg.toFixed(1) : ""}
                    badgeAccent={!isPlanned && avg > 0}
                    tmdbSettings={tmdbSettings}
                    onOpen={openMoviePage}
                  />
                );
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

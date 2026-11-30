import { useMemo, useState } from "react";
import { ArrowLeft, Bookmark, Calendar, Film, Pencil, Sparkles, Star } from "lucide-react";
import { useApp } from "../context/AppContext";
import { resolveTmdbPosterUrl } from "../lib/tmdb";
import { formatAccountCreationDate, formatDate, getAverageRating, getUserLabel } from "../lib/utils";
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
    setSettingsState,
    setAuthOpen
  } = useApp();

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

  if (!profileUser) {
    return (
      <main className="board profile-board">
        <div className="profile-page-wrap">
          <button className="movie-back-pill" type="button" onClick={closeProfilePage}>
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Назад к списку</span>
          </button>
          <div className="empty-state movie-not-found">
            <h3>{selectedProfileId === "me" && !currentUser ? "Войдите в аккаунт" : "Профиль не найден"}</h3>
            <p>
              {selectedProfileId === "me" && !currentUser
                ? "Чтобы просматривать свой профиль, войдите в систему."
                : "Возможно, пользователь ещё не загружен или ссылка устарела."}
            </p>
            {selectedProfileId === "me" && !currentUser ? (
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

  return (
    <main className="board profile-board">
      <div className="profile-page-wrap">
        <div className="profile-topbar">
          <button className="movie-back-pill" type="button" onClick={closeProfilePage}>
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Назад к списку</span>
          </button>
          {isOwnProfile ? (
            <button
              className="movie-action-pill"
              type="button"
              onClick={() => setSettingsState({ open: true, section: "account" })}
            >
              <Pencil size={14} aria-hidden="true" />
              <span>Редактировать профиль</span>
            </button>
          ) : null}
        </div>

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
        </section>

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
                    badgeText={isPlanned ? "По плану" : avg > 0 ? avg.toFixed(1) : ""}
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

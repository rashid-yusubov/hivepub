import { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  LayoutGrid,
  LayoutList,
  MessageSquare,
  Star,
  X
} from "lucide-react";
import { useApp } from "../context/AppContext";
import {
  getAllRatings,
  getAverageRating,
  getMaskedUserInfo,
  getUserLabel
} from "../lib/utils";
import { MovieCard } from "./MovieCard";
import { PosterSlot } from "./PosterSlot";
import { UserAvatar } from "./UserAvatar";

const RATINGS_VIEW_KEY = "pidr-ratings-view-v1";

function formatCompactDate(ms) {
  if (!ms) return "";
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "short",
    year: "numeric"
  }).format(d).replace(/\s*г\.?$/, "");
}

export function RatingsPage() {
  const {
    currentUser,
    users,
    movies,
    tmdbSettings,
    openMoviePage,
    openProfilePage
  } = useApp();

  const [tab, setTab] = useState("scores"); // "scores" | "reviews"
  const [sortBy, setSortBy] = useState("watched"); // "watched" | "rating" | "reviews" | "released"
  const [sortDirection, setSortDirection] = useState("desc"); // "desc" | "asc"
  const [genreFilter, setGenreFilter] = useState("all");
  const [memberFilter, setMemberFilter] = useState("all");
  const [reviewSort, setReviewSort] = useState("date"); // "date" | "rating"
  const [viewMode, setViewMode] = useState(() => {
    try {
      return localStorage.getItem(RATINGS_VIEW_KEY) === "grid" ? "grid" : "list";
    } catch {
      return "list";
    }
  });

  const handleViewMode = (mode) => {
    setViewMode(mode);
    try {
      localStorage.setItem(RATINGS_VIEW_KEY, mode);
    } catch {
      // ignore storage errors
    }
  };

  const ratedMovies = useMemo(() => {
    return movies
      .filter((m) => m.status !== "planned")
      .filter((movie) => getAverageRating(movie) > 0 || Object.keys(movie.userReviews || {}).length > 0);
  }, [movies]);

  const allReviews = useMemo(() => {
    const items = [];
    for (const movie of movies) {
      const reviewsMap = movie.userReviews || {};
      for (const [userId, review] of Object.entries(reviewsMap)) {
        if (!review?.text) continue;
        const matchedUser = users.find((u) => u.id === userId) || null;
        const { label, avatarUser } = getMaskedUserInfo(Boolean(currentUser), matchedUser, review.label);
        const ratingVal = Number(movie.userRatings?.[userId]?.value || 0);
        items.push({
          key: `${movie.id}:${userId}`,
          movie,
          userId,
          authorLabel: label,
          avatarUser,
          rating: ratingVal,
          text: review.text,
          updatedAtMs: Number(review.updatedAtMs || 0)
        });
      }
    }
    return items;
  }, [movies, users, currentUser]);

  const availableGenres = useMemo(() => {
    const set = new Set();
    for (const movie of ratedMovies) {
      if (!movie.genre) continue;
      for (const raw of movie.genre.split(",")) {
        const g = raw.trim();
        if (g) set.add(g);
      }
    }
    return [...set].sort((a, b) => a.localeCompare(b, "ru"));
  }, [ratedMovies]);

  const activeMembers = useMemo(() => {
    if (!currentUser) return [];
    const ids = new Set();
    for (const movie of ratedMovies) {
      for (const [uid, entry] of Object.entries(movie.userRatings || {})) {
        if (Number(entry?.value) > 0) ids.add(uid);
      }
    }
    for (const rev of allReviews) ids.add(rev.userId);
    return [...ids]
      .map((uid) => {
        const u = users.find((item) => item.id === uid);
        return u ? { id: uid, label: getUserLabel(u) } : null;
      })
      .filter(Boolean)
      .sort((a, b) => a.label.localeCompare(b.label, "ru"));
  }, [currentUser, ratedMovies, allReviews, users]);

  const direction = sortDirection === "asc" ? -1 : 1;

  const filteredMovies = useMemo(() => {
    return ratedMovies
      .filter((movie) => {
        if (genreFilter !== "all") {
          const genres = String(movie.genre || "").split(",").map((g) => g.trim().toLowerCase());
          if (!genres.includes(genreFilter.toLowerCase())) return false;
        }
        if (memberFilter !== "all") {
          if (!(Number(movie.userRatings?.[memberFilter]?.value || 0) > 0)) return false;
        }
        return true;
      })
      .slice()
      .sort((a, b) => {
        if (sortBy === "watched") {
          const byDate = String(b.watchedOn || "").localeCompare(String(a.watchedOn || ""));
          return (byDate || (getAverageRating(b) - getAverageRating(a))) * direction;
        }
        if (sortBy === "reviews") {
          const diff = Object.keys(b.userReviews || {}).length - Object.keys(a.userReviews || {}).length;
          return (diff || (getAverageRating(b) - getAverageRating(a))) * direction;
        }
        if (sortBy === "released") {
          return ((Number(b.year || 0) - Number(a.year || 0)) || (getAverageRating(b) - getAverageRating(a))) * direction;
        }
        const diff = getAverageRating(b) - getAverageRating(a);
        return (diff || (getAllRatings(b).length - getAllRatings(a).length)) * direction;
      });
  }, [ratedMovies, genreFilter, memberFilter, sortBy, direction]);

  const filteredReviews = useMemo(() => {
    return allReviews
      .filter((review) => (memberFilter === "all" ? true : review.userId === memberFilter))
      .slice()
      .sort((a, b) => {
        if (reviewSort === "rating") {
          const ra = a.rating > 0 ? a.rating : -1;
          const rb = b.rating > 0 ? b.rating : -1;
          return ((rb - ra) || (b.updatedAtMs - a.updatedAtMs)) * direction;
        }
        return (b.updatedAtMs - a.updatedAtMs) * direction;
      });
  }, [allReviews, memberFilter, reviewSort, direction]);

  const activeChips = useMemo(() => {
    const chips = [];
    if (tab === "scores" && genreFilter !== "all") {
      chips.push({
        id: "genre",
        label: genreFilter,
        onRemove: () => setGenreFilter("all")
      });
    }
    if (memberFilter !== "all") {
      const m = activeMembers.find((item) => item.id === memberFilter);
      chips.push({
        id: "member",
        label: m ? m.label : "Участник",
        onRemove: () => setMemberFilter("all")
      });
    }
    return chips;
  }, [tab, genreFilter, memberFilter, activeMembers]);

  const handleResetFilters = () => {
    setGenreFilter("all");
    setMemberFilter("all");
  };

  const isScoresTab = tab === "scores";
  const sortDirectionLabel = sortDirection === "asc"
    ? "Порядок сортировки: по возрастанию"
    : "Порядок сортировки: по убыванию";

  return (
    <main className="board">
      <section className="panel collection-panel library-panel" aria-labelledby="ratings-title">
        <header className="library-header">
          <div className="library-header-top">
            <div className="library-title-group">
              <h1 id="ratings-title" className="library-title">Оценки</h1>
            </div>
          </div>

          <div className="library-tabs" role="tablist" aria-label="Раздел оценок">
            <button
              type="button"
              role="tab"
              aria-selected={isScoresTab}
              className="library-tab"
              onClick={() => setTab("scores")}
            >
              <span>Фильмы</span>
              <span className="library-tab-count">{ratedMovies.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={!isScoresTab}
              className="library-tab"
              onClick={() => setTab("reviews")}
            >
              <span>Комментарии</span>
              <span className="library-tab-count">{allReviews.length}</span>
            </button>
          </div>
        </header>

        <div className="library-toolbar" role="region" aria-label="Фильтры и сортировка">
          <div className="library-toolbar-controls">
            {isScoresTab ? (
              <select
                className="library-select"
                aria-label="Сортировать"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="rating">По рейтингу</option>
                <option value="watched">По просмотру</option>
                <option value="reviews">По комментариям</option>
                <option value="released">По году</option>
              </select>
            ) : (
              <select
                className="library-select"
                aria-label="Сортировать комментарии"
                value={reviewSort}
                onChange={(e) => setReviewSort(e.target.value)}
              >
                <option value="date">По дате</option>
                <option value="rating">По рейтингу</option>
              </select>
            )}

            <button
              type="button"
              className="library-sort-dir"
              aria-label={sortDirectionLabel}
              aria-pressed={sortDirection === "asc"}
              title={sortDirectionLabel}
              onClick={() => setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"))}
            >
              {sortDirection === "asc"
                ? <ArrowUp size={16} aria-hidden="true" />
                : <ArrowDown size={16} aria-hidden="true" />}
            </button>

            {isScoresTab && availableGenres.length > 0 ? (
              <select
                className="library-select"
                aria-label="Жанр"
                value={genreFilter}
                onChange={(e) => setGenreFilter(e.target.value)}
              >
                <option value="all">Все жанры</option>
                {availableGenres.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            ) : null}

            {activeMembers.length > 1 ? (
              <select
                className="library-select library-proposer-select"
                aria-label="Фильтр по участнику"
                value={memberFilter}
                onChange={(e) => setMemberFilter(e.target.value)}
              >
                <option value="all">Все участники</option>
                {activeMembers.map((m) => (
                  <option key={m.id} value={m.id}>{m.label}</option>
                ))}
              </select>
            ) : null}
          </div>

          {isScoresTab ? (
            <>
              <button
                type="button"
                className="library-view-toggle-mobile"
                aria-label={viewMode === "list" ? "Переключить на сетку" : "Переключить на список"}
                title={viewMode === "list" ? "Сетка" : "Список"}
                onClick={() => handleViewMode(viewMode === "list" ? "grid" : "list")}
              >
                {viewMode === "list"
                  ? <LayoutGrid size={17} aria-hidden="true" />
                  : <LayoutList size={17} aria-hidden="true" />}
              </button>

              <div className="library-view-switch" role="group" aria-label="Вид списка">
                <button
                  type="button"
                  className="library-view-btn"
                  aria-label="Список"
                  aria-pressed={viewMode === "list"}
                  title="Список"
                  onClick={() => handleViewMode("list")}
                >
                  <LayoutList size={16} aria-hidden="true" />
                  <span>Список</span>
                </button>
                <button
                  type="button"
                  className="library-view-btn"
                  aria-label="Сетка"
                  aria-pressed={viewMode === "grid"}
                  title="Сетка"
                  onClick={() => handleViewMode("grid")}
                >
                  <LayoutGrid size={16} aria-hidden="true" />
                  <span>Сетка</span>
                </button>
              </div>
            </>
          ) : null}
        </div>

        {activeChips.length > 0 ? (
          <div className="library-chips" role="list" aria-label="Активные фильтры">
            {activeChips.map((chip) => (
              <button
                key={chip.id}
                type="button"
                className="library-chip"
                role="listitem"
                aria-label={`Убрать фильтр: ${chip.label}`}
                onClick={chip.onRemove}
              >
                <span>{chip.label}</span>
                <span className="library-chip-close" aria-hidden="true">
                  <X size={13} />
                </span>
              </button>
            ))}
            {activeChips.length > 1 ? (
              <button type="button" className="library-chip-reset" onClick={handleResetFilters}>
                Сбросить все
              </button>
            ) : null}
          </div>
        ) : null}

        {isScoresTab ? (
          <div className={viewMode === "grid" ? "library-grid" : "library-list"}>
            {!filteredMovies.length ? (
              <div className="library-empty">
                <div className="library-empty-icon" aria-hidden="true">
                  <Star size={24} />
                </div>
                <h2>{ratedMovies.length > 0 ? "Ничего не найдено" : "Оценок пока нет"}</h2>
                <p>
                  {ratedMovies.length > 0
                    ? "Попробуйте ослабить фильтры."
                    : "Когда участники оценят фильмы, они появятся в этом разделе."}
                </p>
                {ratedMovies.length > 0 && activeChips.length > 0 ? (
                  <button type="button" className="library-control-btn" onClick={handleResetFilters}>
                    Сбросить фильтры
                  </button>
                ) : null}
              </div>
            ) : (
              filteredMovies.map((movie) => (
                <MovieCard
                  key={movie.id}
                  movie={movie}
                  viewMode={viewMode}
                  showMemberRatings
                />
              ))
            )}
          </div>
        ) : !filteredReviews.length ? (
          <div className="library-empty">
            <div className="library-empty-icon" aria-hidden="true">
              <MessageSquare size={24} />
            </div>
            <h2>{allReviews.length > 0 ? "Ничего не найдено" : "Комментариев пока нет"}</h2>
            <p>
              {allReviews.length > 0
                ? "Попробуйте ослабить фильтры."
                : "Оставьте первый комментарий на странице любого фильма."}
            </p>
            {allReviews.length > 0 && activeChips.length > 0 ? (
              <button type="button" className="library-control-btn" onClick={handleResetFilters}>
                Сбросить фильтры
              </button>
            ) : null}
          </div>
        ) : (
          <div className="reviews-feed">
            {filteredReviews.map((review) => (
              <article key={review.key} className="review-feed-card">
                <button
                  type="button"
                  className="review-feed-poster-btn"
                  aria-label={review.movie.title}
                  onClick={() => openMoviePage(review.movie.id)}
                >
                  <PosterSlot
                    poster={review.movie.poster}
                    tmdbSettings={tmdbSettings}
                    alt={`Постер: ${review.movie.title}`}
                    className="review-feed-poster"
                    iconSize={18}
                  />
                </button>

                <div className="review-feed-body">
                  <div className="review-feed-head">
                    <div className="review-feed-author">
                      <UserAvatar user={review.avatarUser} size="xs" />
                      {currentUser ? (
                        <button
                          type="button"
                          className="review-feed-author-btn"
                          onClick={() => openProfilePage(review.userId)}
                        >
                          {review.authorLabel}
                        </button>
                      ) : (
                        <strong>{review.authorLabel}</strong>
                      )}
                      {review.updatedAtMs > 0 ? (
                        <span className="review-feed-date">{formatCompactDate(review.updatedAtMs)}</span>
                      ) : null}
                    </div>

                    {review.rating > 0 ? (
                      <span className="review-feed-score">
                        <Star size={12} fill="currentColor" aria-hidden="true" />
                        <span>{review.rating.toFixed(1)}</span>
                      </span>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    className="review-feed-movie"
                    onClick={() => openMoviePage(review.movie.id)}
                  >
                    {review.movie.title}{review.movie.year ? ` (${review.movie.year})` : ""}
                  </button>

                  <p className="review-feed-text">{review.text}</p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

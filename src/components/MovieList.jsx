import { useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, LayoutGrid, LayoutList, Plus, SlidersHorizontal } from "lucide-react";
import { useApp } from "../context/AppContext";
import { compareValues, getAverageRating, getUserLabel } from "../lib/utils";
import { MovieCard } from "./MovieCard";

const CATALOG_VIEW_KEY = "pidr-catalog-view-v1";

function getPaginationItems(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const items = [1];
  const left = Math.max(2, currentPage - 1);
  const right = Math.min(totalPages - 1, currentPage + 1);

  if (left > 2) items.push("ellipsis-left");
  for (let page = left; page <= right; page += 1) items.push(page);
  if (right < totalPages - 1) items.push("ellipsis-right");
  items.push(totalPages);
  return items;
}

export function MovieList() {
  const {
    currentUser,
    users,
    movies,
    activeTab,
    setActiveTab,
    searchQuery,
    filterState,
    updateFilterState,
    currentPage,
    setCurrentPage,
    pageSize,
    setCommandSearchOpen,
    setFilterOpen
  } = useApp();

  const boardRef = useRef(null);
  const [proposerFilter, setProposerFilter] = useState("all");
  const [viewMode, setViewMode] = useState(() => {
    try {
      return localStorage.getItem(CATALOG_VIEW_KEY) === "grid" ? "grid" : "list";
    } catch {
      return "list";
    }
  });

  const handleViewModeChange = (nextMode) => {
    setViewMode(nextMode);
    try {
      localStorage.setItem(CATALOG_VIEW_KEY, nextMode);
    } catch {
      // ignore storage errors
    }
  };

  const isPlannedTab = activeTab === "planned";
  const effectiveSortBy = isPlannedTab && (filterState.sortBy === "watched" || filterState.sortBy === "rating")
    ? "added"
    : filterState.sortBy;

  const filteredMovies = useMemo(() => {
    const tabMovies = movies.filter((m) => (isPlannedTab ? m.status === "planned" : m.status !== "planned"));
    const search = searchQuery.trim().toLowerCase();
    const from = filterState.yearFrom ? Number(filterState.yearFrom) : null;
    const to = filterState.yearTo ? Number(filterState.yearTo) : null;
    const direction = filterState.sortDirection === "asc" ? -1 : 1;

    return tabMovies
      .filter((movie) => {
        if (isPlannedTab && currentUser && proposerFilter !== "all" && movie.createdBy !== proposerFilter) {
          return false;
        }
        if (!search) return true;
        const proposerUser = movie.createdBy ? users.find((u) => u.id === movie.createdBy) : null;
        const proposerLabel = proposerUser ? getUserLabel(proposerUser) : movie.createdByLabel;
        const haystack = `${movie.title} ${movie.genre || ""} ${movie.notes || ""} ${proposerLabel || ""}`.toLowerCase();
        return haystack.includes(search);
      })
      .filter((movie) => {
        const year = Number(movie.year);
        if (!Number.isNaN(year) && movie.year) {
          if (from !== null && year < from) return false;
          if (to !== null && year > to) return false;
        } else if (from !== null || to !== null) {
          return false;
        }

        const movieGenres = (movie.genre || "").split(",").map((g) => g.trim()).filter(Boolean);
        if (filterState.excludedGenres.length && filterState.excludedGenres.some((g) => movieGenres.includes(g))) {
          return false;
        }
        if (!filterState.genres.length) return true;
        if (filterState.strictGenreMatch) {
          return filterState.genres.every((g) => movieGenres.includes(g));
        }
        return filterState.genres.some((g) => movieGenres.includes(g));
      })
      .sort((a, b) => {
        if (effectiveSortBy === "rating") {
          return (getAverageRating(b) - getAverageRating(a)) * direction;
        }
        if (effectiveSortBy === "title") {
          return a.title.localeCompare(b.title, "ru") * direction;
        }
        if (effectiveSortBy === "released") {
          return compareValues(a.year || "", b.year || "") * direction;
        }
        if (effectiveSortBy === "runtime") {
          return (Number(b.runtime || 0) - Number(a.runtime || 0)) * direction;
        }
        if (effectiveSortBy === "added") {
          const aTime = a.createdAt?.seconds || Number(a.createdAt || 0) || 0;
          const bTime = b.createdAt?.seconds || Number(b.createdAt || 0) || 0;
          return (bTime - aTime) * direction;
        }
        return compareValues(a.watchedOn || "", b.watchedOn || "") * direction;
      });
  }, [movies, isPlannedTab, currentUser, proposerFilter, searchQuery, filterState, effectiveSortBy, users]);

  const totalPages = Math.max(1, Math.ceil(filteredMovies.length / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const pagedMovies = filteredMovies.slice((safePage - 1) * pageSize, safePage * pageSize);

  const activeFilterCount = (filterState.yearFrom || filterState.yearTo ? 1 : 0)
    + filterState.genres.length
    + filterState.excludedGenres.length
    + (filterState.strictGenreMatch && filterState.genres.length ? 1 : 0);

  const sortLabels = {
    added: "по дате добавления",
    released: "по году выхода",
    watched: "по дате просмотра",
    rating: "по рейтингу",
    runtime: "по длительности",
    title: "по названию"
  };

  let summary = `Сортировка: ${sortLabels[effectiveSortBy]}, ${filterState.sortDirection === "asc" ? "по возрастанию" : "по убыванию"}`;
  if (filterState.yearFrom || filterState.yearTo) {
    summary += ` • Годы: ${filterState.yearFrom || "−"}–${filterState.yearTo || "−"}`;
  }
  if (filterState.genres.length) summary += ` • Жанры: ${filterState.genres.join(", ")}`;
  if (filterState.excludedGenres.length) summary += ` • Исключить: ${filterState.excludedGenres.join(", ")}`;
  if (filterState.strictGenreMatch && filterState.genres.length) summary += " • Строгое совпадение";
  summary += ` • Фильмов: ${filteredMovies.length}`;

  const goToPage = (page) => {
    setCurrentPage(page);
    boardRef.current?.closest(".board")?.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <main className="board collection-board-bleed">
      <section ref={boardRef} id="collection-panel" className="panel collection-panel" aria-labelledby="collection-title">
        <div className="collection-hero-bleed">
          <div className="collection-hero-ambient" aria-hidden="true" />
          <div className="collection-hero-scrim" aria-hidden="true" />
          <div className="collection-hero-inner">
            <div className="panel-heading">
              <div className="panel-heading-main">
                <h1 id="collection-title" className="panel-title">
                  {isPlannedTab ? "К просмотру" : "Просмотренные фильмы"}
                </h1>
                <div className="mobile-library-tabs" role="tablist" aria-label="Раздел библиотеки">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={!isPlannedTab}
                    className={`mobile-library-tab${!isPlannedTab ? " is-active" : ""}`}
                    onClick={() => setActiveTab("watched")}
                  >
                    Просмотренные
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={isPlannedTab}
                    className={`mobile-library-tab${isPlannedTab ? " is-active" : ""}`}
                    onClick={() => setActiveTab("planned")}
                  >
                    К просмотру
                  </button>
                </div>
              </div>
              {currentUser && isPlannedTab ? (
                <div className="panel-actions">
                  <button
                    id="open-add-movie"
                    className="button button-primary"
                    type="button"
                    onClick={() => setCommandSearchOpen(true)}
                  >
                    <span className="button-content">
                      <Plus size={16} className="button-icon" aria-hidden="true" />
                      <span>Предложить фильм</span>
                    </span>
                  </button>
                </div>
              ) : null}
            </div>

            <div className="toolbar">
              <div className="filter-group">
                <button
                  id="open-filter"
                  className="button button-secondary"
                  type="button"
                  onClick={() => setFilterOpen(true)}
                >
                  <span className="button-content">
                    <SlidersHorizontal size={15} className="button-icon" aria-hidden="true" />
                    <span>Фильтр</span>
                    {activeFilterCount > 0 ? <span className="filter-badge">{activeFilterCount}</span> : null}
                  </span>
                </button>
                <select
                  id="sort-select"
                  aria-label="Сортировать"
                  value={effectiveSortBy}
                  onChange={(e) => updateFilterState({ sortBy: e.target.value })}
                >
                  {isPlannedTab ? (
                    <>
                      <option value="added">По дате добавления</option>
                      <option value="released">По году выхода</option>
                      <option value="runtime">По длительности</option>
                      <option value="title">По названию</option>
                    </>
                  ) : (
                    <>
                      <option value="released">По дате выхода</option>
                      <option value="watched">По дате просмотра</option>
                      <option value="rating">По рейтингу</option>
                      <option value="title">По названию</option>
                    </>
                  )}
                </select>
                <button
                  id="sort-direction"
                  className="sort-toggle"
                  type="button"
                  aria-label="Порядок сортировки"
                  aria-pressed={filterState.sortDirection === "asc"}
                  onClick={() =>
                    updateFilterState((prev) => ({
                      ...prev,
                      sortDirection: prev.sortDirection === "asc" ? "desc" : "asc"
                    }))
                  }
                >
                  <span className="sort-toggle-track">
                    {filterState.sortDirection === "asc" ? <ArrowUp size={16} /> : <ArrowDown size={16} />}
                  </span>
                </button>
                {isPlannedTab && currentUser ? (
                  <select
                    className="profile-filter-select catalog-proposer-select"
                    aria-label="Фильтр по участнику"
                    value={proposerFilter}
                    onChange={(e) => {
                      setProposerFilter(e.target.value);
                      setCurrentPage(1);
                    }}
                  >
                    <option value="all">Все участники</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {getUserLabel(u)}
                      </option>
                    ))}
                  </select>
                ) : null}
              </div>

              <div className="catalog-view-switch" role="group" aria-label="Вид списка">
                <button
                  type="button"
                  className={`catalog-view-btn${viewMode === "list" ? " is-active" : ""}`}
                  aria-label="Список"
                  aria-pressed={viewMode === "list"}
                  title="Список"
                  onClick={() => handleViewModeChange("list")}
                >
                  <LayoutList size={16} aria-hidden="true" />
                  <span>Список</span>
                </button>
                <button
                  type="button"
                  className={`catalog-view-btn${viewMode === "grid" ? " is-active" : ""}`}
                  aria-label="Сетка"
                  aria-pressed={viewMode === "grid"}
                  title="Сетка"
                  onClick={() => handleViewModeChange("grid")}
                >
                  <LayoutGrid size={16} aria-hidden="true" />
                  <span>Сетка</span>
                </button>
              </div>
            </div>

            <div id="filter-summary" className="filter-summary">{summary}</div>
          </div>
        </div>

        <div className="collection-body-wrap">
        <div id="movie-list" className={viewMode === "grid" ? "movie-grid" : "movie-list"} aria-live="polite">
          {!pagedMovies.length ? (
            <div className="empty-state">
              <h3>
                {movies.some((m) => (isPlannedTab ? m.status === "planned" : m.status !== "planned"))
                  ? "Ничего не найдено"
                  : (isPlannedTab ? "Список к просмотру пока пуст" : "Пока нет фильмов")}
              </h3>
              <p>
                {movies.some((m) => (isPlannedTab ? m.status === "planned" : m.status !== "planned"))
                  ? "Попробуйте изменить запрос."
                  : (isPlannedTab
                    ? "Авторизованный пользователь может предложить первый фильм на вечер."
                    : "Авторизованный пользователь может добавить первый фильм.")}
              </p>
            </div>
          ) : (
            pagedMovies.map((movie) => <MovieCard key={movie.id} movie={movie} viewMode={viewMode} />)
          )}
        </div>

        {totalPages > 1 ? (
          <nav id="movie-pagination" className="pagination" aria-label="Страницы каталога">
            <button
              type="button"
              className="pagination-button pagination-nav"
              disabled={safePage <= 1}
              onClick={() => goToPage(safePage - 1)}
            >
              ← Назад
            </button>
            <div className="pagination-pages">
              {getPaginationItems(safePage, totalPages).map((item) =>
                typeof item !== "number" ? (
                  <span key={item} className="pagination-ellipsis" aria-hidden="true">…</span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    className={`pagination-button${item === safePage ? " is-active" : ""}`}
                    aria-current={item === safePage ? "page" : undefined}
                    onClick={() => goToPage(item)}
                  >
                    {item}
                  </button>
                )
              )}
            </div>
            <button
              type="button"
              className="pagination-button pagination-nav"
              disabled={safePage >= totalPages}
              onClick={() => goToPage(safePage + 1)}
            >
              Вперёд →
            </button>
          </nav>
        ) : null}
        </div>
      </section>
    </main>
  );
}

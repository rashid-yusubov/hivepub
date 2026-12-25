import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Film,
  LayoutGrid,
  LayoutList,
  Plus,
  SlidersHorizontal,
  X
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { compareValues, getAverageRating, getCreatedAtMs, getUserLabel } from "../lib/utils";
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
    myLibrary,
    activeTab,
    setActiveTab,
    searchQuery,
    setSearchQuery,
    filterState,
    updateFilterState,
    resetFilters,
    currentPage,
    setCurrentPage,
    pageSize,
    openSearchPage,
    setCommandSearchOpen,
    setAuthOpen,
    setFilterOpen
  } = useApp();

  const boardRef = useRef(null);
  const [proposerFilter, setProposerFilter] = useState("all");
  const [statusMessage, setStatusMessage] = useState("");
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

  const personalMovies = useMemo(() => {
    if (!currentUser) return [];
    const clubById = new Map();
    const clubByTmdb = new Map();
    for (const m of movies) {
      if (m.id) clubById.set(String(m.id), m);
      if (m.tmdbId) clubByTmdb.set(String(m.tmdbId), m);
    }

    return myLibrary.map((entry) => {
      const clubMatch = (entry.movieId && clubById.get(String(entry.movieId)))
        || (entry.tmdbId && clubByTmdb.get(String(entry.tmdbId)))
        || null;
      const myRating = Number(entry.myRating || (clubMatch ? clubMatch.userRatings?.[currentUser.uid]?.value : 0) || 0);

      if (clubMatch) {
        return {
          ...clubMatch,
          entryKey: entry.entryKey,
          status: entry.status === "watched" ? "watched" : "planned",
          watchedOn: entry.status === "watched" ? (entry.watchedAt || clubMatch.watchedOn || "") : "",
          myRating,
          isClubMovie: true,
          clubMovie: clubMatch
        };
      }

      return {
        id: entry.entryKey,
        entryKey: entry.entryKey,
        tmdbId: entry.tmdbId || "",
        title: entry.title || "",
        originalTitle: entry.originalTitle || "",
        year: entry.year || "",
        genre: entry.genre || "",
        runtime: entry.runtime || "",
        director: entry.director || "",
        poster: entry.poster || "",
        notes: entry.notes || "",
        status: entry.status === "watched" ? "watched" : "planned",
        watchedOn: entry.status === "watched" ? (entry.watchedAt || "") : "",
        myRating,
        isClubMovie: false,
        clubMovie: null,
        updatedAtMs: Number(entry.updatedAtMs || 0)
      };
    });
  }, [currentUser, movies, myLibrary]);

  const sharedPlannedMovies = useMemo(
    () => movies.filter((m) => m.status === "planned"),
    [movies]
  );

  const watchedCount = useMemo(
    () => personalMovies.filter((m) => m.status !== "planned").length,
    [personalMovies]
  );
  const plannedCount = sharedPlannedMovies.length;
  const tabTotalCount = isPlannedTab ? plannedCount : watchedCount;

  const filteredMovies = useMemo(() => {
    const tabMovies = isPlannedTab
      ? sharedPlannedMovies
      : personalMovies.filter((m) => m.status !== "planned");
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
        const proposerUser = isPlannedTab && movie.createdBy ? users.find((u) => u.id === movie.createdBy) : null;
        const proposerLabel = isPlannedTab ? (proposerUser ? getUserLabel(proposerUser) : movie.createdByLabel) : "";
        const haystack = `${movie.title} ${movie.originalTitle || ""} ${movie.genre || ""} ${movie.notes || ""} ${proposerLabel || ""}`.toLowerCase();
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
          return ((Number(b.myRating || 0) || getAverageRating(b)) - (Number(a.myRating || 0) || getAverageRating(a))) * direction;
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
          const diff = (Number(b.updatedAtMs) || getCreatedAtMs(b)) - (Number(a.updatedAtMs) || getCreatedAtMs(a));
          if (diff !== 0) return diff * direction;
          return String(a.title || "").localeCompare(String(b.title || ""), "ru") * direction;
        }
        return compareValues(a.watchedOn || "", b.watchedOn || "") * direction;
      });
  }, [sharedPlannedMovies, personalMovies, isPlannedTab, currentUser, proposerFilter, users, searchQuery, filterState, effectiveSortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredMovies.length / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const pagedMovies = filteredMovies.slice(startIndex, startIndex + pageSize);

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

  useEffect(() => {
    const dirLabel = filterState.sortDirection === "asc" ? "по возрастанию" : "по убыванию";
    setStatusMessage(`Фильмов: ${filteredMovies.length}, сортировка ${sortLabels[effectiveSortBy]}, ${dirLabel}`);
  }, [filteredMovies.length, effectiveSortBy, filterState.sortDirection]);

  const activeChips = useMemo(() => {
    const chips = [];
    const trimmedSearch = searchQuery.trim();
    if (trimmedSearch) {
      chips.push({
        id: "search",
        label: `Поиск: «${trimmedSearch}»`,
        onRemove: () => setSearchQuery("")
      });
    }
    if (filterState.yearFrom || filterState.yearTo) {
      chips.push({
        id: "years",
        label: `Годы: ${filterState.yearFrom || "…"}–${filterState.yearTo || "…"}`,
        onRemove: () => updateFilterState({ yearFrom: "", yearTo: "" })
      });
    }
    for (const genre of filterState.genres) {
      chips.push({
        id: `genre-${genre}`,
        label: genre,
        onRemove: () => updateFilterState((prev) => ({
          ...prev,
          genres: prev.genres.filter((g) => g !== genre)
        }))
      });
    }
    for (const genre of filterState.excludedGenres) {
      chips.push({
        id: `exclude-${genre}`,
        label: `Без: ${genre}`,
        onRemove: () => updateFilterState((prev) => ({
          ...prev,
          excludedGenres: prev.excludedGenres.filter((g) => g !== genre)
        }))
      });
    }
    if (filterState.strictGenreMatch && filterState.genres.length > 1) {
      chips.push({
        id: "strict",
        label: "Все жанры сразу",
        onRemove: () => updateFilterState({ strictGenreMatch: false })
      });
    }
    if (isPlannedTab && currentUser && proposerFilter !== "all") {
      const proposerUser = users.find((u) => u.id === proposerFilter);
      chips.push({
        id: "proposer",
        label: `От: ${proposerUser ? getUserLabel(proposerUser) : proposerFilter}`,
        onRemove: () => {
          setProposerFilter("all");
          setCurrentPage(1);
        }
      });
    }
    return chips;
  }, [
    searchQuery,
    setSearchQuery,
    filterState,
    updateFilterState,
    isPlannedTab,
    currentUser,
    proposerFilter,
    users,
    setCurrentPage
  ]);

  const handleResetAll = () => {
    resetFilters();
    setProposerFilter("all");
    if (searchQuery.trim()) setSearchQuery("");
  };

  const goToPage = (page) => {
    setCurrentPage(page);
    boardRef.current?.closest(".board")?.scrollTo({ top: 0, behavior: "smooth" });
  };

  const rangeStart = filteredMovies.length ? startIndex + 1 : 0;
  const rangeEnd = Math.min(startIndex + pageSize, filteredMovies.length);
  const sortDirectionLabel = filterState.sortDirection === "asc"
    ? "Порядок сортировки: по возрастанию"
    : "Порядок сортировки: по убыванию";

  return (
    <main className="board">
      <section ref={boardRef} id="collection-panel" className="panel collection-panel library-panel" aria-labelledby="collection-title">
        <header className="library-header">
          <div className="library-header-top">
            <div className="library-title-group">
              <h1 id="collection-title" className="library-title">
                {isPlannedTab ? "К просмотру" : "Просмотренные"}
              </h1>
            </div>

            {currentUser && isPlannedTab ? (
              <button
                type="button"
                className="library-add-btn library-add-btn-mobile"
                aria-label="Предложить фильм"
                onClick={() => setCommandSearchOpen(true)}
              >
                <Plus size={20} aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div className="library-tabs" role="tablist" aria-label="Раздел библиотеки">
            <button
              type="button"
              role="tab"
              aria-selected={!isPlannedTab}
              className="library-tab"
              onClick={() => setActiveTab("watched")}
            >
              <span>Просмотренные</span>
              <span className="library-tab-count">{watchedCount}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isPlannedTab}
              className="library-tab"
              onClick={() => setActiveTab("planned")}
            >
              <span>К просмотру</span>
              <span className="library-tab-count">{plannedCount}</span>
            </button>
          </div>

          {currentUser && isPlannedTab ? (
            <button
              id="open-add-movie"
              className="library-add-btn library-add-btn-desktop"
              type="button"
              onClick={() => setCommandSearchOpen(true)}
            >
              <Plus size={16} aria-hidden="true" />
              <span>Предложить фильм</span>
            </button>
          ) : null}
        </header>

        <div className="library-toolbar" role="region" aria-label="Фильтры и сортировка">
          <div className="library-toolbar-controls">
            <button
              id="open-filter"
              className={`library-control-btn${activeFilterCount > 0 ? " is-active" : ""}`}
              type="button"
              aria-label={activeFilterCount > 0 ? `Фильтр, активно: ${activeFilterCount}` : "Фильтр"}
              onClick={() => setFilterOpen(true)}
            >
              <SlidersHorizontal size={16} aria-hidden="true" />
              <span className="library-control-btn-label">Фильтр</span>
              {activeFilterCount > 0 ? (
                <span className="library-filter-count">{activeFilterCount}</span>
              ) : null}
            </button>

            <select
              id="sort-select"
              className="library-select"
              aria-label="Сортировать"
              value={effectiveSortBy}
              onChange={(e) => updateFilterState({ sortBy: e.target.value })}
            >
              {isPlannedTab ? (
                <>
                  <option value="added">По добавлению</option>
                  <option value="released">По году</option>
                  <option value="runtime">По времени</option>
                  <option value="title">По названию</option>
                </>
              ) : (
                <>
                  <option value="released">По году</option>
                  <option value="watched">По просмотру</option>
                  <option value="rating">По рейтингу</option>
                  <option value="title">По названию</option>
                </>
              )}
            </select>

            <button
              id="sort-direction"
              className="library-sort-dir"
              type="button"
              aria-label={sortDirectionLabel}
              aria-pressed={filterState.sortDirection === "asc"}
              title={sortDirectionLabel}
              onClick={() =>
                updateFilterState((prev) => ({
                  ...prev,
                  sortDirection: prev.sortDirection === "asc" ? "desc" : "asc"
                }))
              }
            >
              {filterState.sortDirection === "asc"
                ? <ArrowUp size={16} aria-hidden="true" />
                : <ArrowDown size={16} aria-hidden="true" />}
            </button>
          </div>

          <button
            type="button"
            className="library-view-toggle-mobile"
            aria-label={viewMode === "list" ? "Переключить на сетку" : "Переключить на список"}
            title={viewMode === "list" ? "Сетка" : "Список"}
            onClick={() => handleViewModeChange(viewMode === "list" ? "grid" : "list")}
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
              onClick={() => handleViewModeChange("list")}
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
              onClick={() => handleViewModeChange("grid")}
            >
              <LayoutGrid size={16} aria-hidden="true" />
              <span>Сетка</span>
            </button>
          </div>

          {isPlannedTab && currentUser ? (
            <select
              className="library-select library-proposer-select"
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
              <button type="button" className="library-chip-reset" onClick={handleResetAll}>
                Сбросить все
              </button>
            ) : null}
          </div>
        ) : null}

        <p role="status" className="visually-hidden">{statusMessage}</p>

        <div id="movie-list" className={viewMode === "grid" ? "library-grid" : "library-list"}>
          {!isPlannedTab && !currentUser ? (
            <div className="library-empty">
              <div className="library-empty-icon" aria-hidden="true">
                <Film size={24} />
              </div>
              <h2>Войдите в аккаунт</h2>
              <p>Ваш личный список «Просмотренные» доступен после авторизации.</p>
              <button type="button" className="library-add-btn" onClick={() => setAuthOpen(true)}>
                <span>Войти</span>
              </button>
            </div>
          ) : !pagedMovies.length ? (
            <div className="library-empty">
              <div className="library-empty-icon" aria-hidden="true">
                <Film size={24} />
              </div>
              <h2>
                {tabTotalCount > 0
                  ? "Ничего не найдено"
                  : (isPlannedTab ? "Список к просмотру пока пуст" : "Пока нет просмотренных фильмов")}
              </h2>
              <p>
                {tabTotalCount > 0
                  ? "Попробуйте ослабить фильтры или изменить поисковый запрос."
                  : (isPlannedTab
                    ? "Предложите первый фильм, который хотите посмотреть вместе."
                    : "Отмечайте просмотренные фильмы через «+ В список» или оценивайте фильмы клуба.")}
              </p>
              {tabTotalCount > 0 && activeChips.length > 0 ? (
                <button type="button" className="library-control-btn" onClick={handleResetAll}>
                  Сбросить фильтры
                </button>
              ) : isPlannedTab && currentUser ? (
                <button type="button" className="library-add-btn" onClick={() => setCommandSearchOpen(true)}>
                  <Plus size={16} aria-hidden="true" />
                  <span>Предложить фильм</span>
                </button>
              ) : !isPlannedTab ? (
                <button type="button" className="library-add-btn" onClick={() => openSearchPage()}>
                  <Plus size={16} aria-hidden="true" />
                  <span>Открыть поиск</span>
                </button>
              ) : null}
            </div>
          ) : (
            pagedMovies.map((movie) => (
              <MovieCard
                key={movie.entryKey || movie.id}
                movie={movie}
                viewMode={viewMode}
                personalOnly={!isPlannedTab}
              />
            ))
          )}
        </div>

        {totalPages > 1 ? (
          <nav id="movie-pagination" className="library-pagination" aria-label="Страницы каталога">
            <span className="library-pagination-info">
              {rangeStart}–{rangeEnd} из {filteredMovies.length}
            </span>
            <div className="library-pagination-controls">
              <button
                type="button"
                className="library-page-btn"
                aria-label="Предыдущая страница"
                disabled={safePage <= 1}
                onClick={() => goToPage(safePage - 1)}
              >
                <ChevronLeft size={16} aria-hidden="true" />
              </button>
              {getPaginationItems(safePage, totalPages).map((item) =>
                typeof item !== "number" ? (
                  <span key={item} className="pagination-ellipsis" aria-hidden="true">…</span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    className="library-page-btn"
                    aria-label={`Страница ${item}`}
                    aria-current={item === safePage ? "page" : undefined}
                    onClick={() => goToPage(item)}
                  >
                    {item}
                  </button>
                )
              )}
              <button
                type="button"
                className="library-page-btn"
                aria-label="Следующая страница"
                disabled={safePage >= totalPages}
                onClick={() => goToPage(safePage + 1)}
              >
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </div>
          </nav>
        ) : null}
      </section>
    </main>
  );
}

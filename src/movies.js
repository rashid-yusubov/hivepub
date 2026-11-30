import {
  addDoc,
  addMovieRefs,
  collection,
  db,
  deleteDoc,
  doc,
  editMovieRefs,
  elements,
  getDocs,
  onSnapshot,
  serverTimestamp,
  setDoc,
  state,
  updateDoc,
  writeBatch
} from "./context.js";
import { filterState } from "./context.js";
import { compareValues, createEmptyState, escapeHtml, formatDate, formatRuntime, getReadableError, getTodayInputValue, normalizeMovieTitle, readImageFileAsDataUrl } from "./utils.js";
import { getMovieSearchResultsCount, matchesFilter, getSortDirectionMultiplier, populateYearInputs, renderFilterSummary, renderGenreOptions, resetFilterState } from "./filters.js";
import { getAverageRating, getAllRatings, clampRating, openRatingDialog } from "./ratings.js";
import { getCurrentUserLabel, getUserAvatarMarkup, getUserLabel, isAdmin, setStatus } from "./ui.js";
import { resolveTmdbPosterUrl } from "./tmdb.js";

let refreshAppDataCallback = async () => {};
let openAuthDialogCallback = () => {};
let openDialogCallback = () => {};
const MOVIES_CACHE_KEY = "pidr-movies-cache-v1";

let moviesRealtimeUnsubscribe = null;
let ratingsRealtimeUnsubscribers = new Map();
let moviesRealtimeStarted = false;

export function configureMovies({ refreshAppData, openAuthDialog, openDialog }) {
  refreshAppDataCallback = refreshAppData;
  openAuthDialogCallback = openAuthDialog;
  openDialogCallback = openDialog;
}

export function isPlannedMovie(movie) {
  return movie?.status === "planned";
}

function getProposerInfo(movie) {
  const user = movie?.createdBy
    ? state.users.find((entry) => entry.id === movie.createdBy)
    : null;

  if (user) {
    return {
      user,
      label: getUserLabel(user)
    };
  }

  const fallbackLabel = String(movie?.createdByLabel || "").trim();
  if (!fallbackLabel) {
    return null;
  }

  return {
    user: { displayName: fallbackLabel, email: fallbackLabel, photoURL: "" },
    label: fallbackLabel
  };
}

export function renderCollectionTabs() {
  const plannedCount = state.movies.filter(isPlannedMovie).length;
  const watchedCount = state.movies.length - plannedCount;
  const isPlannedTab = state.activeTab === "planned";

  if (elements.tabWatchedCount) {
    elements.tabWatchedCount.textContent = String(watchedCount);
  }
  if (elements.tabPlannedCount) {
    elements.tabPlannedCount.textContent = String(plannedCount);
  }

  elements.collectionTabs?.forEach((button) => {
    const isActive = button.dataset.collectionTab === state.activeTab;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-selected", String(isActive));
  });

  if (elements.collectionTitle) {
    elements.collectionTitle.textContent = isPlannedTab ? "Фильмы по плану" : "Просмотренные фильмы";
  }

  const addButtonLabel = elements.openAddMovie?.querySelector(".button-content > span:last-child");
  if (addButtonLabel) {
    addButtonLabel.textContent = isPlannedTab ? "Предложить фильм" : "Добавить фильм";
  }
}

function updateDerivedUi() {
  // Обновляем то, что зависит от списка фильмов (вкладки, жанры, годы, счётчик по фильтрам)
  renderCollectionTabs();
  populateYearInputs();
  renderGenreOptions();
  renderMovies();
  renderFilterSummary(getMovieSearchResultsCount);
}

function subscribeToMovieRatings(movieId) {
  if (ratingsRealtimeUnsubscribers.has(movieId)) {
    return;
  }

  const ratingsRef = collection(db, "movies", movieId, "ratings");
  const unsubscribe = onSnapshot(ratingsRef, (ratingsSnapshot) => {
    const ratings = {};
    const userRatings = {};

    ratingsSnapshot.forEach((ratingDoc) => {
      const ratingData = ratingDoc.data() || {};
      const value = Number(ratingData.value);
      if (Number.isNaN(value)) {
        return;
      }

      const userFromState = state.users.find((user) => user.id === ratingDoc.id);
      const label = userFromState
        ? getUserLabel(userFromState)
        : (ratingData.userLabel || ratingData.userEmail || ratingDoc.id);

      ratings[label] = value;
      userRatings[ratingDoc.id] = { label, value };
    });

    const movie = state.movies.find((item) => item.id === movieId);
    if (movie) {
      movie.ratings = ratings;
      movie.userRatings = userRatings;
    }

    // Для отрисовки списка достаточно renderMovies()
    renderMovies();
  });

  ratingsRealtimeUnsubscribers.set(movieId, unsubscribe);
}

export function startMoviesRealtime() {
  if (moviesRealtimeStarted) {
    return;
  }
  moviesRealtimeStarted = true;

  moviesRealtimeUnsubscribe = onSnapshot(collection(db, "movies"), (moviesSnapshot) => {
    const incomingIds = new Set(moviesSnapshot.docs.map((d) => d.id));

    // Удаляем подписки и объекты для удалённых фильмов
    for (const [movieId, unsubscribe] of ratingsRealtimeUnsubscribers.entries()) {
      if (!incomingIds.has(movieId)) {
        try {
          unsubscribe();
        } catch {
          // ignore
        }
        ratingsRealtimeUnsubscribers.delete(movieId);
      }
    }

    // Синхронизируем state.movies по данным документов
    const nextMovies = moviesSnapshot.docs.map((snapshotDoc) => {
      const data = snapshotDoc.data() || {};
      const existing = state.movies.find((m) => m.id === snapshotDoc.id);

      return {
        id: snapshotDoc.id,
        title: data.title || "",
        originalTitle: data.originalTitle || "",
        tmdbId: data.tmdbId || "",
        status: data.status === "planned" ? "planned" : "watched",
        createdBy: data.createdBy || "",
        createdByLabel: data.createdByLabel || "",
        year: data.year || "",
        watchedOn: data.watchedOn || "",
        genre: data.genre || "",
        director: data.director || "",
        runtime: data.runtime || "",
        poster: data.poster || "",
        notes: data.notes || "",
        createdAt: data.createdAt || null,
        // ratings и userRatings обновятся отдельными подписками
        ratings: existing?.ratings || {},
        userRatings: existing?.userRatings || {}
      };
    });

    state.movies = nextMovies.sort((left, right) => compareValues(left.watchedOn || "", right.watchedOn || ""));
    saveMoviesToCache(state.movies);

    // Гарантируем, что у каждого фильма есть подписка на рейтинги
    for (const movieId of incomingIds) {
      subscribeToMovieRatings(movieId);
    }

    updateDerivedUi();
  });
}

export function stopMoviesRealtime() {
  if (moviesRealtimeUnsubscribe) {
    try {
      moviesRealtimeUnsubscribe();
    } catch {
      // ignore
    }
    moviesRealtimeUnsubscribe = null;
  }

  for (const [, unsubscribe] of ratingsRealtimeUnsubscribers.entries()) {
    try {
      unsubscribe();
    } catch {
      // ignore
    }
  }
  ratingsRealtimeUnsubscribers.clear();
  moviesRealtimeStarted = false;
}

export async function loadMoviesFromFirestore() {
  const snapshot = await getDocs(collection(db, "movies"));
  const movies = await Promise.all(snapshot.docs.map(loadMovieSnapshot));
  state.movies = movies.sort((left, right) => compareValues(left.watchedOn || "", right.watchedOn || ""));
  saveMoviesToCache(state.movies);
}

export function loadMoviesFromCache() {
  try {
    const raw = localStorage.getItem(MOVIES_CACHE_KEY);
    if (!raw) {
      return [];
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed
      .map((movie) => ({
        id: String(movie.id || ""),
        title: String(movie.title || ""),
        originalTitle: String(movie.originalTitle || ""),
        tmdbId: String(movie.tmdbId || ""),
        status: movie.status === "planned" ? "planned" : "watched",
        createdBy: String(movie.createdBy || ""),
        createdByLabel: String(movie.createdByLabel || ""),
        year: String(movie.year || ""),
        watchedOn: String(movie.watchedOn || ""),
        genre: String(movie.genre || ""),
        director: String(movie.director || ""),
        runtime: String(movie.runtime || ""),
        poster: String(movie.poster || ""),
        notes: String(movie.notes || ""),
        createdAt: movie.createdAt || null,
        ratings: movie.ratings && typeof movie.ratings === "object" ? movie.ratings : {},
        userRatings: movie.userRatings && typeof movie.userRatings === "object" ? movie.userRatings : {}
      }))
      .filter((movie) => movie.id && movie.title)
      .sort((left, right) => compareValues(left.watchedOn || "", right.watchedOn || ""));
  } catch {
    return [];
  }
}

function saveMoviesToCache(movies) {
  try {
    localStorage.setItem(MOVIES_CACHE_KEY, JSON.stringify(movies));
  } catch {
    // ignore cache write errors (quota/private mode)
  }
}

export function renderMovies() {
  elements.movieList.innerHTML = "";
  renderCollectionTabs();

  const isPlannedTab = state.activeTab === "planned";
  const tabMovies = state.movies.filter((movie) => (isPlannedTab ? isPlannedMovie(movie) : !isPlannedMovie(movie)));
  const searchTerm = elements.searchInput.value.trim().toLowerCase();
  const sortedMovies = tabMovies
    .filter((movie) => {
      const proposer = getProposerInfo(movie);
      const haystack = `${movie.title} ${movie.genre || ""} ${movie.notes || ""} ${proposer?.label || ""}`.toLowerCase();
      return haystack.includes(searchTerm);
    })
    .filter(matchesFilter)
    .sort(getMovieSorter(filterState.sortBy));

  if (!sortedMovies.length) {
    const title = tabMovies.length
      ? "Ничего не найдено"
      : (isPlannedTab ? "В планах пока пусто" : "Пока нет фильмов");
    const text = tabMovies.length
      ? "Попробуйте изменить запрос."
      : (isPlannedTab
        ? "Авторизованный пользователь может предложить первый фильм на вечер."
        : "Авторизованный пользователь может добавить первый фильм.");
    elements.movieList.append(createEmptyState(title, text));
    renderPagination(0);
    return;
  }

  const totalPages = Math.max(1, Math.ceil(sortedMovies.length / state.pageSize));
  state.currentPage = Math.min(Math.max(1, state.currentPage), totalPages);
  const startIndex = (state.currentPage - 1) * state.pageSize;
  const pagedMovies = sortedMovies.slice(startIndex, startIndex + state.pageSize);

  pagedMovies.forEach((movie) => {
    const card = document.createElement("article");
    card.className = "movie-card";
    card.tabIndex = 0;
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", `Подробнее о фильме «${movie.title}»`);

    const planned = isPlannedMovie(movie);
    const proposer = getProposerInfo(movie);
    const proposerMarkup = proposer
      ? `<div class="movie-proposer"><span class="movie-proposer-label">Предложил:</span><span class="user-inline">${getUserAvatarMarkup(proposer.user, "user-avatar-xs")}<span>${escapeHtml(proposer.label)}</span></span></div>`
      : "";

    let sideMarkup = "";
    if (planned) {
      sideMarkup = `
        <div class="planned-pill">По плану</div>
        ${state.currentUser ? `
          <div class="rate-user-actions">
            <button class="button button-secondary mark-watched-button" type="button">
              <span class="button-content"><span class="button-icon" aria-hidden="true">✓</span><span>Посмотрели</span></span>
            </button>
          </div>
        ` : ""}
      `;
    } else {
      const average = getAverageRating(movie);
      const currentUserRating = state.currentUser ? movie.userRatings?.[state.currentUser.uid]?.value : null;
      const rateButtonLabel = currentUserRating ? "Изменить" : "Оценить";
      const rateButtonMeta = currentUserRating ? `<span class="rate-user-pill">★ ${Number(currentUserRating).toFixed(1)}</span>` : "";
      sideMarkup = `
        <div class="score-pill">${average.toFixed(1)}</div>
        <div class="rate-user-actions">
          <button class="button button-secondary rate-button" type="button">
            <span class="button-content"><span class="button-icon" aria-hidden="true">★</span><span>${rateButtonLabel}</span>${rateButtonMeta}</span>
          </button>
        </div>
      `;
    }

    const totalRatings = planned ? 0 : getAllRatings(movie).length;

    card.innerHTML = `
      ${renderPoster(movie)}
      <div class="movie-main">
        <div class="movie-copy">
          <div class="movie-title-row">
            <h3>${escapeHtml(movie.title)}</h3>
            ${movie.year ? `<span class="movie-year">${escapeHtml(movie.year)}</span>` : ""}
          </div>
          <p class="movie-meta">${escapeHtml(formatMovieMeta(movie) || "Без жанра")}${totalRatings ? ` • Оценок: ${totalRatings}` : ""}</p>
          ${planned ? proposerMarkup : ""}
          <p class="movie-description">${escapeHtml(movie.notes || "Описание пока не добавлено.")}</p>
        </div>
        <div class="movie-side">
          ${sideMarkup}
        </div>
      </div>
    `;

    const rateButton = card.querySelector(".rate-button");
    if (rateButton) {
      rateButton.addEventListener("click", (event) => {
        event.stopPropagation();
        openRatingDialog(movie.id);
      });
    }

    const watchedButton = card.querySelector(".mark-watched-button");
    if (watchedButton) {
      watchedButton.addEventListener("click", (event) => {
        event.stopPropagation();
        void markMovieWatched(movie.id);
      });
    }

    applyPosterFallback(card);

    card.addEventListener("click", () => openDetailsDialog(movie.id));
    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openDetailsDialog(movie.id);
      }
    });

    elements.movieList.append(card);
  });

  renderPagination(totalPages);
}

function getPaginationItems(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const items = [1];
  const left = Math.max(2, currentPage - 1);
  const right = Math.min(totalPages - 1, currentPage + 1);

  if (left > 2) {
    items.push("ellipsis-left");
  }
  for (let page = left; page <= right; page += 1) {
    items.push(page);
  }
  if (right < totalPages - 1) {
    items.push("ellipsis-right");
  }
  items.push(totalPages);
  return items;
}

function renderPagination(totalPages) {
  if (!elements.moviePagination) {
    return;
  }

  elements.moviePagination.innerHTML = "";
  if (totalPages <= 1) {
    elements.moviePagination.hidden = true;
    return;
  }

  elements.moviePagination.hidden = false;

  const goToPage = (page) => {
    state.currentPage = page;
    renderMovies();
    elements.collectionPanel?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const prevButton = document.createElement("button");
  prevButton.type = "button";
  prevButton.className = "pagination-button pagination-nav";
  prevButton.textContent = "← Назад";
  prevButton.disabled = state.currentPage <= 1;
  prevButton.addEventListener("click", () => goToPage(state.currentPage - 1));
  elements.moviePagination.append(prevButton);

  const pagesWrap = document.createElement("div");
  pagesWrap.className = "pagination-pages";

  getPaginationItems(state.currentPage, totalPages).forEach((item) => {
    if (typeof item !== "number") {
      const dots = document.createElement("span");
      dots.className = "pagination-ellipsis";
      dots.textContent = "…";
      dots.setAttribute("aria-hidden", "true");
      pagesWrap.append(dots);
      return;
    }

    const pageButton = document.createElement("button");
    pageButton.type = "button";
    pageButton.className = `pagination-button${item === state.currentPage ? " is-active" : ""}`;
    pageButton.textContent = String(item);
    if (item === state.currentPage) {
      pageButton.setAttribute("aria-current", "page");
    }
    pageButton.addEventListener("click", () => goToPage(item));
    pagesWrap.append(pageButton);
  });

  elements.moviePagination.append(pagesWrap);

  const nextButton = document.createElement("button");
  nextButton.type = "button";
  nextButton.className = "pagination-button pagination-nav";
  nextButton.textContent = "Вперёд →";
  nextButton.disabled = state.currentPage >= totalPages;
  nextButton.addEventListener("click", () => goToPage(state.currentPage + 1));
  elements.moviePagination.append(nextButton);
}

export function renderRatingFields(container) {
  container.innerHTML = "";

  if (!state.currentUser) {
    container.append(createEmptyState("Требуется вход", "Оценки доступны только после авторизации."));
    return;
  }

  if (!state.friends.length) {
    container.append(createEmptyState("Нет пользователей", "Сначала кто-то должен зарегистрироваться или войти."));
    return;
  }

  state.friends.forEach((friend) => {
    const user = state.users.find((item) => item.email === friend);
    const fragment = elements.ratingTemplate.content.cloneNode(true);
    const avatar = fragment.querySelector(".rating-avatar");
    const name = fragment.querySelector(".rating-name");
    const input = fragment.querySelector(".rating-input");

    if (avatar) {
      avatar.outerHTML = getUserAvatarMarkup(user, "user-avatar-xs rating-avatar");
    }
    name.textContent = getUserLabel(user);
    input.name = `rating-${friend}`;
    input.dataset.friend = friend;
    input.setAttribute("aria-label", `Оценка для ${getUserLabel(user)}`);

    container.append(fragment);
  });
}

export async function handleMovieSubmit(event) {
  await saveMovieForm(event, addMovieRefs, { mode: "create" });
}

export async function handleEditMovieSubmit(event) {
  await saveMovieForm(event, editMovieRefs, { mode: "edit" });
}

export async function markMovieWatched(movieId) {
  if (!state.currentUser) {
    openAuthDialogCallback();
    return;
  }

  const movie = state.movies.find((item) => item.id === movieId);
  if (!movie) {
    return;
  }

  const watchedOn = getTodayInputValue();

  try {
    await updateDoc(doc(db, "movies", movieId), {
      status: "watched",
      watchedOn,
      updatedAt: serverTimestamp()
    });

    movie.status = "watched";
    movie.watchedOn = watchedOn;
    setStatus(`«${movie.title}» перенесён в просмотренные.`, "success", "movieAdd");
    if (!moviesRealtimeStarted) {
      await refreshAppDataCallback();
    } else {
      updateDerivedUi();
    }
    openRatingDialog(movieId);
  } catch (error) {
    setStatus(getReadableError(error), "error", "movieEdit");
  }
}

export async function removeMovie(movieId) {
  const movie = state.movies.find((item) => item.id === movieId);
  const canDeletePlannedOwn = Boolean(
    movie && isPlannedMovie(movie) && state.currentUser && movie.createdBy === state.currentUser.uid
  );

  if (!isAdmin() && !canDeletePlannedOwn) {
    return;
  }

  if (!confirm("Удалить этот фильм из коллекции?")) {
    return;
  }

  try {
    const ratingsSnapshot = await getDocs(collection(db, "movies", movieId, "ratings"));
    const batch = writeBatch(db);

    ratingsSnapshot.forEach((item) => batch.delete(item.ref));
    batch.delete(doc(db, "movies", movieId));
    await batch.commit();
    setStatus("Фильм удалён из коллекции.", "success", "delete");
    if (!moviesRealtimeStarted) {
      await refreshAppDataCallback();
    }
  } catch (error) {
    setStatus(getReadableError(error), "error", "delete");
  }
}

export async function clearAllData() {
  if (!isAdmin()) {
    return;
  }

  if (!confirm("Удалить все фильмы и оценки?")) {
    return;
  }

  try {
    for (const movie of state.movies) {
      const ratingsSnapshot = await getDocs(collection(db, "movies", movie.id, "ratings"));
      const batch = writeBatch(db);
      ratingsSnapshot.forEach((item) => batch.delete(item.ref));
      batch.delete(doc(db, "movies", movie.id));
      await batch.commit();
    }

    resetMovieForm(addMovieRefs);
    resetMovieForm(editMovieRefs);
    resetFilterState({ closeDialog: false, rerender: false });
    elements.searchInput.value = "";
    elements.clearSearch.hidden = true;
    setStatus("Все фильмы и оценки удалены.", "success", "delete");
    if (!moviesRealtimeStarted) {
      await refreshAppDataCallback();
    }
  } catch (error) {
    setStatus(getReadableError(error), "error", "delete");
  }
}

export function setMovieFormMode(status = "watched") {
  const isPlanned = status === "planned";
  if (elements.movieStatus) {
    elements.movieStatus.value = isPlanned ? "planned" : "watched";
  }
  if (elements.movieDateField) {
    elements.movieDateField.hidden = isPlanned;
  }
  if (elements.movieRatingsSection) {
    elements.movieRatingsSection.hidden = isPlanned;
  }

  const submitLabel = elements.movieSubmitButton?.querySelector(".button-content > span:last-child");
  if (submitLabel) {
    submitLabel.textContent = isPlanned ? "Добавить в план" : "Сохранить";
  }
}

export function openMovieDialog() {
  resetMovieForm(addMovieRefs);
  setMovieFormMode(state.activeTab === "planned" ? "planned" : "watched");
  setMovieDialogStage("search");
  openDialogCallback(elements.movieDialog);
  requestAnimationFrame(() => elements.movieLookupQuery.focus());
}

export function openManualMovieDialog() {
  resetMovieForm(addMovieRefs);
  setMovieFormMode(state.activeTab === "planned" ? "planned" : "watched");
  setMovieDialogStage("form");
  openDialogCallback(elements.movieDialog);
  requestAnimationFrame(() => elements.movieTitle.focus());
}

export function openMovieEditor(movieId) {
  const movie = state.movies.find((item) => item.id === movieId);
  if (!movie || !isAdmin()) {
    return;
  }

  resetMovieForm(editMovieRefs);
  setMovieEditingState(editMovieRefs, movieId);
  fillMovieForm(movie, editMovieRefs);
  openDialogCallback(elements.editMovieDialog);
}

export function openDetailsDialog(movieId) {
  const movie = state.movies.find((item) => item.id === movieId);
  if (!movie) {
    return;
  }

  renderMovieDetailsInto(elements.detailsContent, movie, { isDialog: true });
  openDialogCallback(elements.detailsDialog);
}

function renderMovieDetailsInto(container, movie, { isDialog = false } = {}) {
  const planned = isPlannedMovie(movie);
  const proposer = getProposerInfo(movie);
  const canDeletePlannedOwn = Boolean(planned && state.currentUser && movie.createdBy === state.currentUser.uid);

  const namedRatings = Object.entries(movie.userRatings || {})
    .map(([userId, item]) => {
      const user = state.users.find((entry) => entry.id === userId);
      const removeButton = isAdmin()
        ? `<button class="icon-button details-rating-delete" type="button" data-user-id="${escapeHtml(userId)}" aria-label="Удалить оценку ${escapeHtml(item.label)}">×</button>`
        : "";
      return `<li><span class="user-inline">${getUserAvatarMarkup(user, "user-avatar-xs")}<span>${escapeHtml(item.label)}</span></span><strong>${Number(item.value).toFixed(1)}</strong>${removeButton}</li>`;
    })
    .join("");

  const editAction = isAdmin()
    ? `
      <button class="button button-secondary details-edit" type="button">
        <span class="button-content"><span class="button-icon" aria-hidden="true">✎</span><span>Редактировать</span></span>
      </button>
    `
    : "";
  const deleteAction = (isAdmin() || canDeletePlannedOwn)
    ? `
      <button class="ghost-link details-delete" type="button">
        <span class="button-content"><span class="button-icon" aria-hidden="true">⌫</span><span>Удалить фильм</span></span>
      </button>
    `
    : "";
  const tmdbLink = movie.tmdbId
    ? `<a class="ghost-link details-tmdb-link" href="https://www.themoviedb.org/movie/${encodeURIComponent(movie.tmdbId)}" target="_blank" rel="noopener noreferrer">TMDB ↗</a>`
    : "";
  const originalTitleMarkup = movie.originalTitle && movie.originalTitle !== movie.title
    ? `<p class="details-original-title">${escapeHtml(movie.originalTitle)}</p>`
    : "";
  const directorMarkup = movie.director
    ? `<p class="details-director"><strong>Режиссёр:</strong> ${escapeHtml(movie.director)}</p>`
    : "";
  const proposerMarkup = proposer
    ? `<p class="details-proposer"><strong>Предложил:</strong> <span class="user-inline">${getUserAvatarMarkup(proposer.user, "user-avatar-xs")}<span>${escapeHtml(proposer.label)}</span></span></p>`
    : "";

  let primarySideMarkup = "";
  if (planned) {
    primarySideMarkup = `
      <div class="details-score-block">
        <div class="planned-pill details-planned-pill">По плану</div>
      </div>
      <div class="details-actions">
        ${state.currentUser ? `
          <button class="button button-primary details-mark-watched" type="button">
            <span class="button-content"><span class="button-icon" aria-hidden="true">✓</span><span>Посмотрели</span></span>
          </button>
        ` : ""}
        ${tmdbLink}
        ${editAction}
        ${deleteAction}
      </div>
    `;
  } else {
    const currentUserRating = state.currentUser ? movie.userRatings?.[state.currentUser.uid]?.value : null;
    const detailsRateLabel = currentUserRating ? "Изменить" : "Оценить";
    const detailsRateMeta = currentUserRating ? `<span class="rate-user-pill details-rate-pill">★ ${Number(currentUserRating).toFixed(1)}</span>` : "";
    primarySideMarkup = `
      <div class="details-score-block">
        <div class="score-pill details-score-pill">${getAverageRating(movie).toFixed(1)}</div>
      </div>
      <div class="details-actions">
        <div class="rate-user-actions">
          <button class="button button-secondary details-rate" type="button">
            <span class="button-content"><span class="button-icon" aria-hidden="true">★</span><span>${detailsRateLabel}</span>${detailsRateMeta}</span>
          </button>
        </div>
        ${tmdbLink}
        ${editAction}
        ${deleteAction}
      </div>
    `;
  }

  container.innerHTML = `
    <div class="details-layout">
      ${renderPoster(movie, "details-poster")}
      <div class="details-main">
        <div class="details-top">
          <div class="details-copy">
            <h3 class="details-title">${escapeHtml(movie.title)}${movie.year ? ` <span>(${escapeHtml(movie.year)})</span>` : ""}</h3>
            ${originalTitleMarkup}
            <p class="details-subtitle">${escapeHtml(formatMovieMeta(movie) || "Без жанра и даты")}</p>
            ${directorMarkup}
            ${proposerMarkup}
            <p class="details-notes">${escapeHtml(movie.notes || "Описание пока не добавлено.")}</p>
          </div>
          <div class="details-side">
            ${primarySideMarkup}
          </div>
        </div>
        ${planned ? "" : `
          <div class="details-ratings">
            <section class="details-ratings-block">
              <h3>Оценки пользователей</h3>
              ${namedRatings ? `<ul>${namedRatings}</ul>` : `<p class="panel-hint">Пока нет.</p>`}
            </section>
          </div>
        `}
      </div>
    </div>
  `;

  const detailsRateButton = container.querySelector(".details-rate");
  if (detailsRateButton) {
    detailsRateButton.addEventListener("click", () => {
      if (isDialog) {
        elements.detailsDialog.close();
      }
      openRatingDialog(movie.id);
    });
  }

  const detailsMarkWatchedButton = container.querySelector(".details-mark-watched");
  if (detailsMarkWatchedButton) {
    detailsMarkWatchedButton.addEventListener("click", async () => {
      if (isDialog) {
        elements.detailsDialog.close();
      }
      await markMovieWatched(movie.id);
    });
  }

  applyPosterFallback(container);

  if (isAdmin()) {
    const editBtn = container.querySelector(".details-edit");
    if (editBtn) {
      editBtn.addEventListener("click", () => {
        if (isDialog) {
          elements.detailsDialog.close();
        }
        openMovieEditor(movie.id);
      });
    }

    container.querySelectorAll(".details-rating-delete").forEach((button) => {
      button.addEventListener("click", async () => {
        await deleteNamedRating(movie.id, button.dataset.userId || "");
      });
    });
  }

  const deleteBtn = container.querySelector(".details-delete");
  if (deleteBtn) {
    deleteBtn.addEventListener("click", async () => {
      if (isDialog) {
        elements.detailsDialog.close();
      }
      await removeMovie(movie.id);
    });
  }
}

export function fillMovieFormFromLookup(movie) {
  addMovieRefs.title().value = movie.title || "";
  addMovieRefs.originalTitle().value = movie.originalTitle || "";
  addMovieRefs.tmdbId().value = movie.tmdbId || "";
  addMovieRefs.year().value = movie.year || "";
  addMovieRefs.genre().value = movie.genre || "";
  addMovieRefs.director().value = movie.director || "";
  addMovieRefs.runtime().value = movie.runtime || "";
  addMovieRefs.notes().value = movie.notes || "";
  addMovieRefs.posterUrl().value = movie.poster || "";
  addMovieRefs.posterFile().value = "";
  setMovieDialogStage("form");
}

export function handleMovieFormReset(event) {
  const keepStage = Boolean(event?.currentTarget === elements.resetMovieFormButton);
  resetMovieForm(addMovieRefs, { keepStage });
}

export function resetMovieEditorForm() {
  resetMovieForm(editMovieRefs);
}

function getMovieSorter(mode) {
  const direction = getSortDirectionMultiplier();

  if (mode === "rating") {
    return (a, b) => (getAverageRating(b) - getAverageRating(a)) * direction;
  }

  if (mode === "title") {
    return (a, b) => a.title.localeCompare(b.title, "ru") * direction;
  }

  if (mode === "released") {
    return (a, b) => compareValues(a.year || "", b.year || "") * direction;
  }

  return (a, b) => compareValues(a.watchedOn || "", b.watchedOn || "") * direction;
}

function formatMovieMeta(movie) {
  const parts = [];
  if (movie.genre) {
    parts.push(movie.genre);
  }
  const runtimeLabel = formatRuntime(movie.runtime);
  if (runtimeLabel) {
    parts.push(runtimeLabel);
  }
  if (!isPlannedMovie(movie) && movie.watchedOn) {
    parts.push(formatDate(movie.watchedOn));
  }
  return parts.join(" • ");
}

function renderPoster(movie, extraClass = "") {
  const className = extraClass ? `poster-slot ${extraClass}` : "poster-slot";
  if (movie.poster) {
    const fallbackText = escapeHtml(movie.genre || "Постер");
    return `<div class="${className}" data-poster-fallback="${fallbackText}"><img src="${escapeHtml(resolveTmdbPosterUrl(movie.poster))}" alt="Постер: ${escapeHtml(movie.title)}"></div>`;
  }

  return `<div class="${className}">${escapeHtml(movie.genre || "Постер")}</div>`;
}

function applyPosterFallback(container) {
  container.querySelectorAll(".poster-slot img").forEach((image) => {
    image.addEventListener("error", () => {
      const slot = image.closest(".poster-slot");
      if (!slot) {
        return;
      }

      const fallback = slot.dataset.posterFallback || "Постер";
      slot.textContent = fallback;
    }, { once: true });
  });
}

async function loadMovieSnapshot(snapshot) {
  const data = snapshot.data();
  const ratings = {};
  const userRatings = {};

  try {
    const ratingsSnapshot = await getDocs(collection(db, "movies", snapshot.id, "ratings"));
    ratingsSnapshot.forEach((ratingDoc) => {
      const ratingData = ratingDoc.data();
      const userFromState = state.users.find((user) => user.id === ratingDoc.id);
      const label = userFromState ? getUserLabel(userFromState) : (ratingData.userLabel || ratingData.userEmail || ratingDoc.id);
      ratings[label] = Number(ratingData.value);
      userRatings[ratingDoc.id] = { label, value: Number(ratingData.value) };
    });
  } catch (error) {
    console.error("Не удалось загрузить оценки фильма для гостя.", error);
  }

  return {
    id: snapshot.id,
    title: data.title || "",
    originalTitle: data.originalTitle || "",
    tmdbId: data.tmdbId || "",
    status: data.status === "planned" ? "planned" : "watched",
    createdBy: data.createdBy || "",
    createdByLabel: data.createdByLabel || "",
    year: data.year || "",
    watchedOn: data.watchedOn || "",
    genre: data.genre || "",
    director: data.director || "",
    runtime: data.runtime || "",
    poster: data.poster || "",
    notes: data.notes || "",
    ratings,
    userRatings,
    createdAt: data.createdAt || null
  };
}

function getMovieFormRatings(container) {
  const ratingsMap = new Map();

  state.users.forEach((user) => {
    const field = container.querySelector(`[data-friend="${CSS.escape(user.email)}"]`);
    const value = field?.value.trim();
    if (!value) {
      return;
    }

    const normalizedValue = clampRating(value);
    if (!normalizedValue) {
      throw new Error(`У оценки пользователя ${user.email} должен быть шаг 0.5.`);
    }

    ratingsMap.set(user.id, {
      userId: user.id,
      userEmail: user.email,
      userLabel: getUserLabel(user),
      value: normalizedValue
    });
  });

  return ratingsMap;
}

async function saveMovieForm(event, refs, options) {
  event.preventDefault();

  if (options.mode === "edit" && !isAdmin()) {
    setStatus("Только администратор может редактировать фильмы.", "error", "movieEdit");
    return;
  }

  if (options.mode === "create" && !state.currentUser) {
    setStatus("Чтобы добавить фильм, нужно войти в аккаунт.", "error", "movieAdd");
    return;
  }

  const toastIcon = options.mode === "edit" ? "movieEdit" : "movieAdd";
  const formData = new FormData(refs.form());
  const editingMovieId = refs.editId().value.trim();
  const title = String(formData.get("title") || "").trim();

  if (!title) {
    setStatus("Введите название фильма.", "error", toastIcon);
    return;
  }

  const status = String(formData.get("status") || "").trim() === "planned" ? "planned" : "watched";
  const isPlannedCreate = options.mode === "create" && status === "planned";

  let ratingsMap = new Map();
  if (!isPlannedCreate) {
    try {
      ratingsMap = getMovieFormRatings(refs.ratingsFields());
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Введите корректные оценки с шагом 0.5.", "error", "rating");
      return;
    }
  }

  const year = String(formData.get("year") || "").trim();
  const duplicateIgnoreId = options.mode === "edit" ? editingMovieId : "";
  if (hasDuplicateMovie(title, year, duplicateIgnoreId)) {
    setStatus("Такой фильм уже есть в списке.", "error", toastIcon);
    return;
  }

  try {
    const poster = await getPosterValue(refs);
    const payload = {
      title,
      originalTitle: String(formData.get("originalTitle") || "").trim(),
      tmdbId: String(formData.get("tmdbId") || "").trim(),
      status,
      year,
      watchedOn: isPlannedCreate ? "" : String(formData.get("watchedOn") || "").trim(),
      genre: String(formData.get("genre") || "").trim(),
      director: String(formData.get("director") || "").trim(),
      runtime: String(formData.get("runtime") || "").replace(/\D+/g, "").slice(0, 3),
      poster,
      notes: String(formData.get("notes") || "").trim(),
      updatedAt: serverTimestamp()
    };

    if (options.mode === "edit") {
      if (!editingMovieId) {
        setStatus("Не удалось определить фильм для редактирования.", "error", "movieEdit");
        return;
      }

      const existingMovie = state.movies.find((item) => item.id === editingMovieId);
      const selectedProposerId = String(formData.get("createdBy") || "").trim();
      const proposerUser = selectedProposerId
        ? state.users.find((user) => user.id === selectedProposerId)
        : null;
      payload.createdBy = selectedProposerId;
      payload.createdByLabel = proposerUser
        ? getUserLabel(proposerUser)
        : (selectedProposerId && existingMovie?.createdBy === selectedProposerId ? existingMovie.createdByLabel || "" : "");

      await updateDoc(doc(db, "movies", editingMovieId), payload);
      await syncMovieRatings(editingMovieId, ratingsMap);
    } else {
      const movieRef = await addDoc(collection(db, "movies"), {
        ...payload,
        createdBy: state.currentUser?.uid || "",
        createdByLabel: getCurrentUserLabel(),
        createdAt: serverTimestamp()
      });
      if (!isPlannedCreate) {
        await syncMovieRatings(movieRef.id, ratingsMap);
      }
    }

    resetMovieForm(refs);
    refs.dialog().close();
    const successText = options.mode === "edit"
      ? `Фильм «${title}» обновлён.`
      : (isPlannedCreate ? `Фильм «${title}» добавлен в план.` : `Фильм «${title}» добавлен.`);
    setStatus(successText, "success", toastIcon);
    if (!moviesRealtimeStarted) {
      await refreshAppDataCallback();
    }
  } catch (error) {
    setStatus(getReadableError(error), "error", toastIcon);
  }
}

async function syncMovieRatings(movieId, ratingsMap) {
  const ratingsCollection = collection(db, "movies", movieId, "ratings");
  const existingSnapshot = await getDocs(ratingsCollection);
  const batch = writeBatch(db);

  existingSnapshot.forEach((ratingDoc) => {
    if (!ratingsMap.has(ratingDoc.id)) {
      batch.delete(ratingDoc.ref);
    }
  });

  ratingsMap.forEach((rating, userId) => {
    batch.set(doc(db, "movies", movieId, "ratings", userId), {
      userId,
      userEmail: rating.userEmail,
      userLabel: rating.userLabel,
      value: rating.value,
      updatedAt: serverTimestamp()
    });
  });

  await batch.commit();
}

async function deleteNamedRating(movieId, userId) {
  if (!isAdmin()) {
    return;
  }

  try {
    await deleteDoc(doc(db, "movies", movieId, "ratings", userId));
    const movie = state.movies.find((item) => item.id === movieId);
    if (movie?.userRatings?.[userId]) {
      const removedLabel = movie.userRatings[userId].label;
      delete movie.userRatings[userId];
      if (removedLabel && movie.ratings) {
        delete movie.ratings[removedLabel];
      }
    }
    setStatus("Оценка удалена.", "success", "delete");
    if (!moviesRealtimeStarted) {
      await refreshAppDataCallback();
    }
    openDetailsDialog(movieId);
  } catch (error) {
    setStatus(getReadableError(error), "error", "delete");
  }
}

function renderProposerOptions(selectElement, selectedUserId = "", fallbackLabel = "") {
  if (!selectElement) {
    return;
  }

  selectElement.innerHTML = '<option value="">Не указан</option>';
  state.users.forEach((user) => {
    const option = document.createElement("option");
    option.value = user.id;
    option.textContent = getUserLabel(user);
    selectElement.append(option);
  });

  if (selectedUserId && !state.users.some((user) => user.id === selectedUserId)) {
    const fallbackOption = document.createElement("option");
    fallbackOption.value = selectedUserId;
    fallbackOption.textContent = fallbackLabel || selectedUserId;
    selectElement.append(fallbackOption);
  }

  selectElement.value = selectedUserId || "";
}

function fillMovieForm(movie, refs) {
  refs.title().value = movie.title || "";
  refs.originalTitle().value = movie.originalTitle || "";
  refs.tmdbId().value = movie.tmdbId || "";
  if (refs.status?.()) {
    refs.status().value = isPlannedMovie(movie) ? "planned" : "watched";
  }
  if (refs.proposer?.()) {
    renderProposerOptions(refs.proposer(), movie.createdBy || "", movie.createdByLabel || "");
  }
  refs.year().value = movie.year || "";
  refs.date().value = movie.watchedOn || getTodayInputValue();
  refs.genre().value = movie.genre || "";
  refs.director().value = movie.director || "";
  refs.runtime().value = movie.runtime || "";
  refs.notes().value = movie.notes || "";
  refs.posterUrl().value = movie.poster || "";
  refs.posterFile().value = "";

  state.users.forEach((user) => {
    const field = refs.ratingsFields().querySelector(`[data-friend="${CSS.escape(user.email)}"]`);
    if (field) {
      field.value = movie.userRatings?.[user.id]?.value ? String(movie.userRatings[user.id].value) : "";
    }
  });
}

function resetMovieForm(refs, { keepStage = false } = {}) {
  clearMovieEditingState(refs);
  refs.form().reset();
  refs.originalTitle().value = "";
  refs.tmdbId().value = "";
  refs.date().value = getTodayInputValue();
  refs.posterUrl().value = "";
  refs.posterFile().value = "";
  clearMovieRatingFields(refs.ratingsFields());
  if (refs.clearLookup) {
    elements.movieLookupQuery.value = "";
    elements.movieLookupResults.innerHTML = "";
    elements.movieLookupStatus.textContent = state.tmdbToken ? "" : "TMDB не настроен. Обратитесь к администратору.";
    if (elements.movieLookupRecent) {
      elements.movieLookupRecent.innerHTML = "";
    }
    if (!keepStage) {
      setMovieDialogStage("search");
    }
  }
}

export function setMovieDialogStage(stage = "search") {
  const normalizedStage = stage === "form" ? "form" : "search";
  elements.movieDialog.dataset.stage = normalizedStage;
  elements.movieSearchStage.hidden = normalizedStage !== "search";
  elements.movieFormStage.hidden = normalizedStage !== "form";
}

function clearMovieRatingFields(container) {
  container.querySelectorAll(".rating-input").forEach((input) => {
    input.value = "";
  });
}

function setMovieEditingState(refs, movieId) {
  refs.editId().value = movieId || "";
  const label = movieId ? "Сохранить изменения" : "Сохранить";
  const button = refs.submitButton();
  const labelSpan = button?.querySelector(".button-content > span:last-child");
  if (labelSpan) {
    labelSpan.textContent = label;
  } else if (button) {
    button.textContent = label;
  }
}

function clearMovieEditingState(refs) {
  setMovieEditingState(refs, "");
}

function getPosterValue(refs) {
  const urlValue = refs.posterUrl().value.trim();
  const file = refs.posterFile().files?.[0];
  if (file) {
    return readImageFileAsDataUrl(file, { maxWidth: 800, maxHeight: 1200, quality: 0.85 });
  }

  return Promise.resolve(urlValue);
}

function hasDuplicateMovie(title, year, excludedMovieId = "") {
  const normalizedTitle = normalizeMovieTitle(title);
  const normalizedYear = String(year || "").trim();

  return state.movies.some((movie) => {
    if (movie.id === excludedMovieId) {
      return false;
    }

    return normalizeMovieTitle(movie.title) === normalizedTitle
      && String(movie.year || "").trim() === normalizedYear;
  });
}

export function exportMoviesData() {
  if (!isAdmin()) {
    return;
  }

  const payload = {
    exportedAt: new Date().toISOString(),
    count: state.movies.length,
    movies: state.movies.map((movie) => ({
      id: movie.id,
      title: movie.title,
      originalTitle: movie.originalTitle || "",
      tmdbId: movie.tmdbId || "",
      year: movie.year || "",
      watchedOn: movie.watchedOn || "",
      genre: movie.genre || "",
      director: movie.director || "",
      runtime: movie.runtime || "",
      poster: movie.poster || "",
      notes: movie.notes || "",
      averageRating: Number(getAverageRating(movie).toFixed(2)),
      ratings: movie.ratings || {}
    }))
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `pidr-movies-${getTodayInputValue()}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  setStatus(`Экспортировано фильмов: ${state.movies.length}.`, "success", "movieAdd");
}

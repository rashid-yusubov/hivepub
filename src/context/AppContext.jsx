import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  ADMIN_EMAIL,
  SETTINGS_DOC_PATH,
  addDoc,
  auth,
  collection,
  db,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  onAuthStateChanged,
  onSnapshot,
  serverTimestamp,
  setDoc,
  signInWithEmailAndPassword,
  signOut,
  updateDoc,
  updateEmail,
  updateProfile,
  writeBatch
} from "../lib/firebase";
import {
  clampRating,
  compareValues,
  getAverageRating,
  getReadableError,
  getTodayInputValue,
  getUserLabel,
  normalizeMovieTitle
} from "../lib/utils";
import { fetchTmdbMovieDetails, searchTmdbMovies } from "../lib/tmdb";
import {
  buildSearchHash,
  buildTabHash,
  loadMoviesFromCache,
  parseMovieIdFromHash,
  parsePersonIdFromHash,
  parseProfileIdFromHash,
  parseSearchRouteFromHash,
  parseTabFromHash,
  parseTmdbMovieIdFromHash,
  saveMoviesToCache
} from "../lib/moviesCache";
import {
  buildLibraryEntryPayload,
  buildUnifiedUserLibrary,
  getLibraryEntryKey,
  isClubMovieRatedByUser
} from "../lib/library";
import { useThemeState } from "../hooks/useThemeState";
import { useToastState } from "../hooks/useToastState";

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [currentRole, setCurrentRole] = useState("guest");
  const [authReady, setAuthReady] = useState(false);
  const [users, setUsers] = useState([]);
  const [movies, setMovies] = useState(() => loadMoviesFromCache());
  const [myRawLibrary, setMyRawLibrary] = useState([]);
  const [tmdbSettings, setTmdbSettings] = useState({
    tmdbToken: "",
    tmdbLanguage: "ru-RU",
    tmdbPosterSize: "w500",
    tmdbAutoProxy: true,
    tmdbUseProxy: false,
    tmdbProxyHost: "",
    tmdbLastProxyUsed: false
  });

  const [activeTab, setActiveTabState] = useState(() => parseTabFromHash());
  const [searchQuery, setSearchQueryState] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 12;

  const [filterState, setFilterState] = useState({
    sortBy: "watched",
    sortDirection: "desc",
    yearFrom: "",
    yearTo: "",
    genres: [],
    excludedGenres: [],
    strictGenreMatch: false
  });

  const { toast, showToast, clearToast } = useToastState();
  const { theme, setTheme, toggleTheme } = useThemeState();

  // Dialog states
  const [authOpen, setAuthOpen] = useState(false);
  const [addMovieState, setAddMovieState] = useState({ open: false, stage: "search" });
  const [ratingMovieId, setRatingMovieId] = useState(null);
  const [selectedMovieId, setSelectedMovieId] = useState(() => parseMovieIdFromHash());
  const [selectedProfileId, setSelectedProfileId] = useState(() => parseProfileIdFromHash());
  const [selectedPersonId, setSelectedPersonId] = useState(() => parsePersonIdFromHash());
  const [selectedTmdbMovieId, setSelectedTmdbMovieId] = useState(() => parseTmdbMovieIdFromHash());
  const [searchRoute, setSearchRoute] = useState(() => parseSearchRouteFromHash());
  const [filterOpen, setFilterOpen] = useState(false);
  const [commandSearchOpen, setCommandSearchOpen] = useState(false);

  const searchPageOpen = searchRoute.open;
  const searchPageQuery = searchRoute.query;

  const syncRouteFromHash = useCallback(() => {
    const nextMovie = parseMovieIdFromHash();
    const nextProfile = parseProfileIdFromHash();
    const nextPerson = parsePersonIdFromHash();
    const nextTmdbMovie = parseTmdbMovieIdFromHash();
    const nextSearch = parseSearchRouteFromHash();
    const isSubRoute = Boolean(nextMovie || nextProfile || nextPerson || nextTmdbMovie || nextSearch.open);

    setSelectedMovieId(nextMovie);
    setSelectedProfileId(nextProfile);
    setSelectedPersonId(nextPerson);
    setSelectedTmdbMovieId(nextTmdbMovie);
    setSearchRoute(nextSearch);
    if (!isSubRoute) {
      setActiveTabState(parseTabFromHash());
    }
  }, []);

  const navigateToHash = useCallback((rawHash, { replace = false, scrollTop = false } = {}) => {
    const normalizedNext = !rawHash || rawHash === "#" ? "#/" : rawHash;
    const rawCurrent = window.location.hash;
    const normalizedCurrent = !rawCurrent || rawCurrent === "#" ? "#/" : rawCurrent;

    if (normalizedCurrent !== normalizedNext) {
      const currentDepth = Number(window.history.state?.hivepubDepth) || 0;
      const nextDepth = replace ? currentDepth : currentDepth + 1;
      const nextState = { ...(window.history.state || {}), hivepubDepth: nextDepth };
      if (replace) {
        window.history.replaceState(nextState, "", normalizedNext);
      } else {
        window.history.pushState(nextState, "", normalizedNext);
      }
    }

    syncRouteFromHash();
    if (scrollTop) {
      const board = document.querySelector(".board");
      if (board) board.scrollTop = 0;
    }
  }, [syncRouteFromHash]);

  const goBackOr = useCallback((fallbackHash = "#/") => {
    const currentDepth = Number(window.history.state?.hivepubDepth) || 0;
    if (currentDepth > 0) {
      window.history.back();
    } else {
      navigateToHash(fallbackHash, { replace: true });
    }
  }, [navigateToHash]);

  useEffect(() => {
    window.addEventListener("popstate", syncRouteFromHash);
    window.addEventListener("hashchange", syncRouteFromHash);
    return () => {
      window.removeEventListener("popstate", syncRouteFromHash);
      window.removeEventListener("hashchange", syncRouteFromHash);
    };
  }, [syncRouteFromHash]);

  const openMoviePage = useCallback((movieId) => {
    if (!movieId) return;
    setAddMovieState({ open: false, stage: "form" });
    navigateToHash(`#/movie/${encodeURIComponent(movieId)}`, { scrollTop: true });
  }, [navigateToHash]);

  const closeMoviePage = useCallback(() => {
    if (window.location.hash.startsWith("#/movie/")) {
      goBackOr(buildTabHash(activeTab));
    } else {
      setSelectedMovieId(null);
    }
  }, [activeTab, goBackOr]);

  const openProfilePage = useCallback((userId = "") => {
    setAddMovieState({ open: false, stage: "form" });
    const nextHash = userId ? `#/profile/${encodeURIComponent(userId)}` : "#/profile";
    navigateToHash(nextHash, { scrollTop: true });
  }, [navigateToHash]);

  const closeProfilePage = useCallback(() => {
    if (window.location.hash.startsWith("#/profile")) {
      goBackOr(buildTabHash(activeTab));
    } else {
      setSelectedProfileId(null);
    }
  }, [activeTab, goBackOr]);

  const openPersonPage = useCallback((personId) => {
    if (!personId) return;
    setAddMovieState({ open: false, stage: "form" });
    navigateToHash(`#/person/${encodeURIComponent(personId)}`, { scrollTop: true });
  }, [navigateToHash]);

  const closePersonPage = useCallback(() => {
    if (window.location.hash.startsWith("#/person/")) {
      goBackOr(buildTabHash(activeTab));
    } else {
      setSelectedPersonId(null);
    }
  }, [activeTab, goBackOr]);

  const openTmdbMoviePage = useCallback((tmdbId) => {
    if (!tmdbId) return;
    setAddMovieState({ open: false, stage: "form" });
    navigateToHash(`#/tmdb/${encodeURIComponent(String(tmdbId))}`, { scrollTop: true });
  }, [navigateToHash]);

  const closeTmdbMoviePage = useCallback(() => {
    if (window.location.hash.startsWith("#/tmdb/")) {
      goBackOr("#/search");
    } else {
      setSelectedTmdbMovieId(null);
    }
  }, [goBackOr]);

  const openSearchPage = useCallback((initial = "") => {
    setAddMovieState({ open: false, stage: "form" });
    const nextHash = typeof initial === "string"
      ? buildSearchHash({ query: initial })
      : buildSearchHash(initial || {});
    navigateToHash(nextHash, { scrollTop: true });
  }, [navigateToHash]);

  const updateSearchRoute = useCallback((patch, { replace = true } = {}) => {
    const current = parseSearchRouteFromHash();
    const next = { ...current, ...patch, open: true };
    const nextHash = buildSearchHash(next);
    navigateToHash(nextHash, { replace });
  }, [navigateToHash]);

  const closeSearchPage = useCallback(() => {
    if (window.location.hash.startsWith("#/search")) {
      goBackOr(buildTabHash(activeTab));
    } else {
      setSearchRoute(parseSearchRouteFromHash());
    }
  }, [activeTab, goBackOr]);
  const [settingsState, setSettingsState] = useState({ open: false, section: "account" });

  const usersRef = useRef(users);
  usersRef.current = users;

  const isAdmin = currentRole === "admin";

  const loadTmdbSettings = useCallback(async () => {
    try {
      const snapshot = await getDoc(doc(db, ...SETTINGS_DOC_PATH));
      const data = snapshot.exists() ? snapshot.data() : {};
      setTmdbSettings((prev) => ({
        ...prev,
        tmdbToken: String(data.tmdbToken || "").trim(),
        tmdbLanguage: typeof data.tmdbLanguage === "string" ? data.tmdbLanguage : "ru-RU",
        tmdbPosterSize: typeof data.tmdbPosterSize === "string" ? data.tmdbPosterSize : "w500",
        tmdbAutoProxy: data.tmdbAutoProxy !== false,
        tmdbUseProxy: data.tmdbUseProxy === true,
        tmdbProxyHost: typeof data.tmdbProxyHost === "string" ? data.tmdbProxyHost : "",
        tmdbLastProxyUsed: false
      }));
    } catch {
      // keep existing settings
    }
  }, []);

  const loadUsersFromFirestore = useCallback(async (uid) => {
    const snapshot = await getDocs(collection(db, "users"));
    const nextUsers = snapshot.docs
      .map((item) => ({
        id: item.id,
        email: item.data().email || "",
        displayName: item.data().displayName || "",
        photoURL: item.data().photoURL || "",
        roleView: item.data().roleView === "admin" ? "admin" : "user",
        active: item.data().active !== false
      }))
      .sort((a, b) => (a.displayName || a.email).localeCompare(b.displayName || b.email, "ru"));
    setUsers(nextUsers);
    const current = nextUsers.find((u) => u.id === uid);
    if (current) {
      setCurrentRole(current.roleView);
    }
    return nextUsers;
  }, []);

  const ensureUserDocument = useCallback(async (user) => {
    const userRef = doc(db, "users", user.uid);
    const snapshot = await getDoc(userRef);
    const nextRole = user.email === ADMIN_EMAIL ? "admin" : "user";
    const profileData = {
      email: user.email || "",
      displayName: user.displayName || "",
      photoURL: user.photoURL || "",
      active: true,
      updatedAt: serverTimestamp()
    };

    if (!snapshot.exists()) {
      await setDoc(userRef, {
        ...profileData,
        roleView: nextRole,
        createdAt: serverTimestamp()
      });
      setCurrentRole(nextRole);
      return;
    }

    const data = snapshot.data();
    const resolvedRole = data.roleView === "admin" ? "admin" : nextRole;
    setCurrentRole(resolvedRole);
    await setDoc(userRef, profileData, { merge: true });

    if (user.email === ADMIN_EMAIL && data.roleView !== "admin") {
      await updateDoc(userRef, { roleView: "admin" });
      setCurrentRole("admin");
    }
  }, []);

  // Realtime movies + ratings listener (with micro-batching to avoid N re-renders on boot)
  useEffect(() => {
    const ratingUnsubs = new Map();
    const pendingRatings = new Map();
    let flushTimer = 0;

    const flushRatings = () => {
      flushTimer = 0;
      if (!pendingRatings.size) return;
      const updates = new Map(pendingRatings);
      pendingRatings.clear();
      setMovies((prev) =>
        prev.map((m) => {
          const patch = updates.get(m.id);
          return patch
            ? { ...m, ratings: patch.ratings, userRatings: patch.userRatings, userReviews: patch.userReviews }
            : m;
        })
      );
    };

    const subscribeRatings = (movieId) => {
      if (ratingUnsubs.has(movieId)) return;
      const unsub = onSnapshot(collection(db, "movies", movieId, "ratings"), (ratingsSnapshot) => {
        const ratings = {};
        const userRatings = {};
        const userReviews = {};
        ratingsSnapshot.forEach((ratingDoc) => {
          const ratingData = ratingDoc.data() || {};
          const userFromState = usersRef.current.find((u) => u.id === ratingDoc.id);
          const label = userFromState
            ? getUserLabel(userFromState)
            : (ratingData.userLabel || ratingData.userEmail || ratingDoc.id);

          const rawValue = ratingData.value;
          const value = rawValue !== undefined && rawValue !== null && rawValue !== "" ? Number(rawValue) : NaN;
          if (!Number.isNaN(value) && value > 0) {
            ratings[label] = value;
            userRatings[ratingDoc.id] = { label, value };
          }

          const reviewText = typeof ratingData.review === "string" ? ratingData.review.trim() : "";
          if (reviewText) {
            const ts = ratingData.reviewUpdatedAt || ratingData.updatedAt || null;
            const updatedMs = ts && typeof ts.toMillis === "function" ? ts.toMillis() : Number(ts) || 0;
            userReviews[ratingDoc.id] = {
              userId: ratingDoc.id,
              label,
              userEmail: ratingData.userEmail || "",
              text: reviewText,
              updatedAtMs: updatedMs
            };
          }
        });

        pendingRatings.set(movieId, { ratings, userRatings, userReviews });
        if (!flushTimer) {
          flushTimer = window.setTimeout(flushRatings, 40);
        }
      });
      ratingUnsubs.set(movieId, unsub);
    };

    const unsubMovies = onSnapshot(collection(db, "movies"), (snapshot) => {
      const incomingIds = new Set(snapshot.docs.map((d) => d.id));
      for (const [mId, unsub] of ratingUnsubs.entries()) {
        if (!incomingIds.has(mId)) {
          try { unsub(); } catch { /* ignore */ }
          ratingUnsubs.delete(mId);
        }
      }

      setMovies((prev) => {
        const nextMovies = snapshot.docs
          .map((docSnap) => {
            const data = docSnap.data() || {};
            const existing = prev.find((m) => m.id === docSnap.id);
            return {
              id: docSnap.id,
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
              ratings: existing?.ratings || {},
              userRatings: existing?.userRatings || {},
              userReviews: existing?.userReviews || {}
            };
          })
          .sort((a, b) => compareValues(a.watchedOn || "", b.watchedOn || ""));
        saveMoviesToCache(nextMovies);
        return nextMovies;
      });

      for (const mId of incomingIds) {
        subscribeRatings(mId);
      }
    });

    return () => {
      window.clearTimeout(flushTimer);
      try { unsubMovies(); } catch { /* ignore */ }
      for (const unsub of ratingUnsubs.values()) {
        try { unsub(); } catch { /* ignore */ }
      }
      ratingUnsubs.clear();
    };
  }, []);

  // Personal library realtime listener for the signed-in user
  useEffect(() => {
    if (!currentUser?.uid) {
      setMyRawLibrary([]);
      return undefined;
    }

    const colRef = collection(db, "users", currentUser.uid, "library");
    const unsub = onSnapshot(
      colRef,
      (snapshot) => {
        const items = snapshot.docs.map((docSnap) => {
          const data = docSnap.data() || {};
          return {
            entryKey: data.entryKey || docSnap.id,
            tmdbId: String(data.tmdbId || ""),
            movieId: String(data.movieId || ""),
            title: String(data.title || ""),
            originalTitle: String(data.originalTitle || ""),
            year: String(data.year || ""),
            genre: String(data.genre || ""),
            runtime: String(data.runtime || ""),
            director: String(data.director || ""),
            poster: String(data.poster || ""),
            notes: String(data.notes || ""),
            status: data.status === "watched" ? "watched" : "planned",
            watchedAt: String(data.watchedAt || ""),
            updatedAt: data.updatedAt || null
          };
        });
        setMyRawLibrary(items);
      },
      () => {
        // Keep graceful empty state if rules are not yet deployed
        setMyRawLibrary([]);
      }
    );

    return () => {
      try { unsub(); } catch { /* ignore */ }
    };
  }, [currentUser?.uid]);

  const myLibrary = useMemo(() => (
    buildUnifiedUserLibrary({
      libraryEntries: myRawLibrary,
      movies,
      uid: currentUser?.uid || ""
    })
  ), [myRawLibrary, movies, currentUser?.uid]);

  const myLibraryByKey = useMemo(() => {
    const map = new Map();
    for (const item of myLibrary) {
      if (item.entryKey) map.set(item.entryKey, item);
      if (item.tmdbId) map.set(`tmdb_${item.tmdbId}`, item);
      if (item.movieId) map.set(`movie_${item.movieId}`, item);
    }
    return map;
  }, [myLibrary]);

  const getPersonalLibraryEntry = useCallback(({ tmdbId = "", movieId = "" } = {}) => {
    if (tmdbId) {
      const hit = myLibraryByKey.get(`tmdb_${String(tmdbId).trim()}`);
      if (hit) return hit;
    }
    if (movieId) {
      const hit = myLibraryByKey.get(`movie_${String(movieId).trim()}`);
      if (hit) return hit;
    }
    return null;
  }, [myLibraryByKey]);

  const setPersonalLibraryStatus = useCallback(async ({ tmdbMovie = null, clubMovie = null, status = "planned" }) => {
    if (!currentUser?.uid) {
      setAuthOpen(true);
      return false;
    }

    const tmdbId = String(tmdbMovie?.tmdbId || tmdbMovie?.id || clubMovie?.tmdbId || "").trim();
    const movieId = String(clubMovie?.id || "").trim();
    const existing = getPersonalLibraryEntry({ tmdbId, movieId });
    const clubMatch = clubMovie
      || (movieId ? movies.find((m) => m.id === movieId) : null)
      || (tmdbId ? movies.find((m) => String(m.tmdbId || "").trim() === tmdbId) : null)
      || null;
    const isRatedInClub = Boolean(clubMatch && isClubMovieRatedByUser(clubMatch, currentUser.uid));

    if (isRatedInClub && status === "none") {
      showToast("У фильма есть ваша оценка — сначала удалите оценку, чтобы убрать его из «Просмотрено».", "error", "delete");
      return false;
    }
    if (existing?.source === "club-planned" && status === "none") {
      showToast("Этот фильм предложен вами в клубе — чтобы убрать его, удалите его на странице фильма.", "error", "delete");
      return false;
    }
    if (isRatedInClub && status === "planned") {
      showToast("Фильм уже оценён вами, поэтому он отмечен как «Просмотрено».", "error", "movieAdd");
      return false;
    }

    const entryKey = existing?.entryKey || getLibraryEntryKey({ tmdbId, movieId });
    if (!entryKey) return false;

    const docRef = doc(db, "users", currentUser.uid, "library", entryKey);

    try {
      if (status === "none") {
        await deleteDoc(docRef);
        showToast("Удалено из вашего списка.", "success", "delete");
        return true;
      }

      const clubWatchedDate = clubMatch && clubMatch.status !== "planned"
        ? String(clubMatch.watchedOn || "").trim()
        : "";
      const payload = buildLibraryEntryPayload({
        tmdbMovie,
        clubMovie: clubMatch || clubMovie,
        status,
        watchedAt: status === "watched" ? (clubWatchedDate || existing?.watchedAt || getTodayInputValue()) : ""
      });
      if (!payload) {
        showToast("Не удалось сохранить фильм в список.", "error", "movieAdd");
        return false;
      }

      await setDoc(docRef, {
        ...payload,
        entryKey,
        updatedAt: serverTimestamp()
      }, { merge: true });

      const label = status === "watched" ? "Просмотрено" : "К просмотру";
      showToast(`«${payload.title}» → ${label}.`, "success", "movieAdd");
      return true;
    } catch (error) {
      const message = getReadableError(error);
      if (message.includes("Firestore rules")) {
        showToast("Обновите правила Firestore (файл firestore.rules) для личных списков.", "error", "movieAdd");
      } else {
        showToast(message, "error", "movieAdd");
      }
      return false;
    }
  }, [currentUser?.uid, getPersonalLibraryEntry, movies, showToast]);

  const syncRatedMovieToLibrary = useCallback(async (movie) => {
    if (!currentUser?.uid || !movie || movie.status === "planned") return;
    const payload = buildLibraryEntryPayload({
      clubMovie: movie,
      status: "watched",
      watchedAt: movie.watchedOn || getTodayInputValue()
    });
    if (!payload) return;
    try {
      await setDoc(doc(db, "users", currentUser.uid, "library", payload.entryKey), {
        ...payload,
        updatedAt: serverTimestamp()
      }, { merge: true });
    } catch {
      // Best-effort sync; unified library still derives watched status from club ratings
    }
  }, [currentUser?.uid]);

  const subscribeUserLibrary = useCallback((uid, onChange) => {
    if (!uid) {
      onChange([]);
      return () => {};
    }
    const colRef = collection(db, "users", uid, "library");
    return onSnapshot(
      colRef,
      (snapshot) => {
        const items = snapshot.docs.map((docSnap) => {
          const data = docSnap.data() || {};
          return {
            entryKey: data.entryKey || docSnap.id,
            tmdbId: String(data.tmdbId || ""),
            movieId: String(data.movieId || ""),
            title: String(data.title || ""),
            originalTitle: String(data.originalTitle || ""),
            year: String(data.year || ""),
            genre: String(data.genre || ""),
            runtime: String(data.runtime || ""),
            director: String(data.director || ""),
            poster: String(data.poster || ""),
            notes: String(data.notes || ""),
            status: data.status === "watched" ? "watched" : "planned",
            watchedAt: String(data.watchedAt || ""),
            updatedAt: data.updatedAt || null
          };
        });
        onChange(items);
      },
      () => {
        onChange([]);
      }
    );
  }, []);

  // Auth listener
  useEffect(() => {
    void loadTmdbSettings();
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setCurrentUser(null);
        setCurrentRole("guest");
        setUsers([]);
        setAuthReady(true);
        return;
      }

      setCurrentUser(user);
      try {
        await ensureUserDocument(user);
        await loadUsersFromFirestore(user.uid);
        await loadTmdbSettings();
      } catch (error) {
        showToast(getReadableError(error), "error", "auth");
        await signOut(auth);
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, [ensureUserDocument, loadTmdbSettings, loadUsersFromFirestore, showToast]);

  const signIn = useCallback(async (email, password) => {
    await signInWithEmailAndPassword(auth, email, password);
    setAuthOpen(false);
    showToast("Авторизация выполнена.", "success", "auth");
  }, [showToast]);

  const logout = useCallback(async () => {
    try {
      await signOut(auth);
      setSettingsState({ open: false, section: "account" });
      setAddMovieState({ open: false, stage: "search" });
      setRatingMovieId(null);
      showToast("Вы вышли из аккаунта.", "success", "logout");
    } catch (error) {
      showToast(getReadableError(error), "error", "logout");
    }
  }, [showToast]);

  const setActiveTab = useCallback((tab) => {
    const nextTab = tab === "planned" || tab === "watched" || tab === "ratings" ? tab : "home";
    setAddMovieState({ open: false, stage: "form" });
    setActiveTabState(nextTab);
    setCurrentPage(1);
    navigateToHash(buildTabHash(nextTab), { scrollTop: true });
  }, [navigateToHash]);

  const setSearchQuery = useCallback((query) => {
    setSearchQueryState(query);
    setCurrentPage(1);
  }, []);

  const updateFilterState = useCallback((updater) => {
    setFilterState((prev) => (typeof updater === "function" ? updater(prev) : { ...prev, ...updater }));
    setCurrentPage(1);
  }, []);

  const resetFilters = useCallback(() => {
    setFilterState((prev) => ({
      ...prev,
      yearFrom: "",
      yearTo: "",
      genres: [],
      excludedGenres: [],
      strictGenreMatch: false
    }));
    setCurrentPage(1);
  }, []);

  const saveMovie = useCallback(async ({ mode, movieId, data, ratingsMap }) => {
    const title = String(data.title || "").trim();
    const year = String(data.year || "").trim();
    const toastIcon = mode === "edit" ? "movieEdit" : "movieAdd";

    if (!title) {
      showToast("Введите название фильма.", "error", toastIcon);
      return false;
    }

    const normalizedTitle = normalizeMovieTitle(title);
    const hasDup = movies.some((m) => {
      if (mode === "edit" && m.id === movieId) return false;
      return normalizeMovieTitle(m.title) === normalizedTitle && String(m.year || "").trim() === year;
    });
    if (hasDup) {
      showToast("Такой фильм уже есть в списке.", "error", toastIcon);
      return false;
    }

    const status = data.status === "planned" ? "planned" : "watched";
    const isPlannedCreate = mode === "create" && status === "planned";

    try {
      const payload = {
        title,
        originalTitle: String(data.originalTitle || "").trim(),
        tmdbId: String(data.tmdbId || "").trim(),
        status,
        year,
        watchedOn: isPlannedCreate ? "" : String(data.watchedOn || "").trim(),
        genre: String(data.genre || "").trim(),
        director: String(data.director || "").trim(),
        runtime: String(data.runtime || "").replace(/\D+/g, "").slice(0, 3),
        poster: String(data.poster || "").trim(),
        notes: String(data.notes || "").trim(),
        updatedAt: serverTimestamp()
      };

      let targetId = movieId;
      if (mode === "edit") {
        const existingMovie = movies.find((m) => m.id === movieId);
        const selectedProposerId = String(data.createdBy || "").trim();
        const proposerUser = selectedProposerId ? users.find((u) => u.id === selectedProposerId) : null;
        payload.createdBy = selectedProposerId;
        payload.createdByLabel = proposerUser
          ? getUserLabel(proposerUser)
          : (selectedProposerId && existingMovie?.createdBy === selectedProposerId ? existingMovie.createdByLabel || "" : "");

        await updateDoc(doc(db, "movies", movieId), payload);
      } else {
        const ref = await addDoc(collection(db, "movies"), {
          ...payload,
          createdBy: currentUser?.uid || "",
          createdByLabel: getUserLabel(currentUser),
          createdAt: serverTimestamp()
        });
        targetId = ref.id;
      }

      if (!isPlannedCreate && ratingsMap) {
        const ratingsCol = collection(db, "movies", targetId, "ratings");
        const existingRatings = await getDocs(ratingsCol);
        const batch = writeBatch(db);
        existingRatings.forEach((docSnap) => {
          if (!ratingsMap.has(docSnap.id)) {
            batch.delete(docSnap.ref);
          }
        });
        ratingsMap.forEach((rating, userId) => {
          batch.set(doc(db, "movies", targetId, "ratings", userId), {
            userId,
            userEmail: rating.userEmail,
            userLabel: rating.userLabel,
            value: rating.value,
            updatedAt: serverTimestamp()
          });
        });
        await batch.commit();
        if (currentUser?.uid && ratingsMap.has(currentUser.uid) && payload.status === "watched") {
          void syncRatedMovieToLibrary({ ...payload, id: targetId });
        }
      }

      const successText = mode === "edit"
        ? `Фильм «${title}» обновлён.`
        : (isPlannedCreate ? `Фильм «${title}» добавлен в план.` : `Фильм «${title}» добавлен.`);
      showToast(successText, "success", toastIcon);
      return true;
    } catch (error) {
      showToast(getReadableError(error), "error", toastIcon);
      return false;
    }
  }, [currentUser, movies, showToast, syncRatedMovieToLibrary, users]);

  const deleteMovie = useCallback(async (movieId) => {
    const movie = movies.find((m) => m.id === movieId);
    const canDeleteOwn = Boolean(movie && movie.status === "planned" && currentUser && movie.createdBy === currentUser.uid);
    if (!isAdmin && !canDeleteOwn) return;
    if (!window.confirm("Удалить этот фильм из коллекции?")) return;

    try {
      const ratingsSnap = await getDocs(collection(db, "movies", movieId, "ratings"));
      const batch = writeBatch(db);
      ratingsSnap.forEach((item) => batch.delete(item.ref));
      batch.delete(doc(db, "movies", movieId));
      await batch.commit();
      if (selectedMovieId === movieId) closeMoviePage();
      showToast("Фильм удалён из коллекции.", "success", "delete");
    } catch (error) {
      showToast(getReadableError(error), "error", "delete");
    }
  }, [closeMoviePage, currentUser, isAdmin, movies, selectedMovieId, showToast]);

  const clearAllMovies = useCallback(async () => {
    if (!isAdmin) return;
    if (!window.confirm("Удалить все фильмы и оценки?")) return;
    try {
      for (const movie of movies) {
        const ratingsSnap = await getDocs(collection(db, "movies", movie.id, "ratings"));
        const batch = writeBatch(db);
        ratingsSnap.forEach((item) => batch.delete(item.ref));
        batch.delete(doc(db, "movies", movie.id));
        await batch.commit();
      }
      resetFilters();
      setSearchQuery("");
      showToast("Все фильмы и оценки удалены.", "success", "delete");
    } catch (error) {
      showToast(getReadableError(error), "error", "delete");
    }
  }, [isAdmin, movies, resetFilters, setSearchQuery, showToast]);

  const markMovieWatched = useCallback(async (movieId) => {
    if (!currentUser) {
      setAuthOpen(true);
      return;
    }
    const movie = movies.find((m) => m.id === movieId);
    if (!movie) return;
    const watchedOn = getTodayInputValue();
    try {
      await updateDoc(doc(db, "movies", movieId), {
        status: "watched",
        watchedOn,
        updatedAt: serverTimestamp()
      });
      showToast(`«${movie.title}» перенесён в просмотренные.`, "success", "movieAdd");
      setRatingMovieId(movieId);
    } catch (error) {
      showToast(getReadableError(error), "error", "movieEdit");
    }
  }, [currentUser, movies, showToast]);

  const fetchUpdatedMoviePayload = useCallback(async (movie) => {
    const onProxy = (usedProxy) => setTmdbSettings((prev) => ({ ...prev, tmdbLastProxyUsed: usedProxy }));
    let targetTmdbId = String(movie.tmdbId || "").trim();
    if (!targetTmdbId && movie.title) {
      const results = await searchTmdbMovies(movie.title, tmdbSettings, onProxy);
      if (results.length) {
        const exactYear = movie.year ? results.find((r) => r.year === String(movie.year)) : null;
        targetTmdbId = String((exactYear || results[0]).id || "");
      }
    }
    if (!targetTmdbId) return null;

    const details = await fetchTmdbMovieDetails(targetTmdbId, tmdbSettings, onProxy);
    if (!details) return null;

    return {
      tmdbId: details.tmdbId || targetTmdbId,
      originalTitle: movie.originalTitle || details.originalTitle || "",
      year: movie.year || details.year || "",
      runtime: movie.runtime || details.runtime || "",
      director: details.director || movie.director || "",
      genre: movie.genre || details.genre || "",
      poster: movie.poster || details.poster || "",
      notes: movie.notes || details.notes || "",
      updatedAt: serverTimestamp()
    };
  }, [tmdbSettings]);

  const refreshMovieFromTmdb = useCallback(async (movieId) => {
    if (!isAdmin) return false;
    if (!tmdbSettings?.tmdbToken) {
      showToast("Укажите TMDB токен в настройках.", "error", "movieEdit");
      return false;
    }
    const movie = movies.find((m) => m.id === movieId);
    if (!movie) return false;

    try {
      const payload = await fetchUpdatedMoviePayload(movie);
      if (!payload) {
        showToast("Фильм не найден в TMDB.", "error", "movieEdit");
        return false;
      }
      await updateDoc(doc(db, "movies", movie.id), payload);
      showToast("Данные фильма обновлены из TMDB.", "success", "movieEdit");
      return true;
    } catch (error) {
      showToast(getReadableError(error), "error", "movieEdit");
      return false;
    }
  }, [fetchUpdatedMoviePayload, isAdmin, movies, showToast, tmdbSettings?.tmdbToken]);

  const refreshAllMissingMoviesFromTmdb = useCallback(async () => {
    if (!isAdmin) return 0;
    if (!tmdbSettings?.tmdbToken) {
      showToast("Укажите TMDB токен в настройках.", "error", "movieEdit");
      return 0;
    }
    const targets = movies.filter((m) => !m.director || !m.tmdbId || !m.runtime);
    if (!targets.length) {
      showToast("Все фильмы уже имеют данные из TMDB.", "success", "movieEdit");
      return 0;
    }

    let updatedCount = 0;
    for (const movie of targets) {
      try {
        const payload = await fetchUpdatedMoviePayload(movie);
        if (payload) {
          await updateDoc(doc(db, "movies", movie.id), payload);
          updatedCount += 1;
        }
      } catch {
        // Continue updating remaining movies
      }
    }

    if (updatedCount > 0) {
      showToast(`Обновлено фильмов из TMDB: ${updatedCount}`, "success", "movieEdit");
    } else {
      showToast("Не удалось обновить фильмы из TMDB.", "error", "movieEdit");
    }
    return updatedCount;
  }, [fetchUpdatedMoviePayload, isAdmin, movies, showToast, tmdbSettings?.tmdbToken]);

  const saveRating = useCallback(async (movieId, rawValue) => {
    if (!currentUser) return false;
    const movie = movies.find((m) => m.id === movieId);
    const value = clampRating(rawValue);
    if (!movie || !value) {
      showToast("Введите корректную оценку.", "error", "rating");
      return false;
    }
    const targetUser = users.find((u) => u.id === currentUser.uid);
    if (!targetUser) {
      showToast("Не удалось определить пользователя для оценки.", "error", "rating");
      return false;
    }
    try {
      await setDoc(doc(db, "movies", movieId, "ratings", targetUser.id), {
        userId: targetUser.id,
        userEmail: targetUser.email,
        userLabel: targetUser.displayName?.trim() || targetUser.email || "Пользователь",
        value,
        updatedAt: serverTimestamp()
      }, { merge: true });
      if (movie.status !== "planned") {
        void syncRatedMovieToLibrary(movie);
      }
      showToast(`Оценка для фильма «${movie.title}» сохранена.`, "success", "rating");
      return true;
    } catch (error) {
      showToast(getReadableError(error), "error", "rating");
      return false;
    }
  }, [currentUser, movies, showToast, syncRatedMovieToLibrary, users]);

  const deleteRating = useCallback(async (movieId, userId) => {
    if (!isAdmin) return;
    try {
      const movie = movies.find((m) => m.id === movieId);
      const hasReview = Boolean(movie?.userReviews?.[userId]?.text);
      if (hasReview) {
        await updateDoc(doc(db, "movies", movieId, "ratings", userId), {
          value: deleteField(),
          updatedAt: serverTimestamp()
        });
      } else {
        await deleteDoc(doc(db, "movies", movieId, "ratings", userId));
      }
      showToast("Оценка удалена.", "success", "delete");
    } catch (error) {
      showToast(getReadableError(error), "error", "delete");
    }
  }, [isAdmin, movies, showToast]);

  const saveReview = useCallback(async (movieId, rawText) => {
    if (!currentUser) return false;
    const movie = movies.find((m) => m.id === movieId);
    const text = String(rawText || "").trim();
    if (!movie) return false;
    if (!text) {
      showToast("Напишите текст комментария.", "error", "info");
      return false;
    }
    const targetUser = users.find((u) => u.id === currentUser.uid);
    if (!targetUser) {
      showToast("Не удалось определить пользователя.", "error", "info");
      return false;
    }
    try {
      await setDoc(doc(db, "movies", movieId, "ratings", targetUser.id), {
        userId: targetUser.id,
        userEmail: targetUser.email,
        userLabel: targetUser.displayName?.trim() || targetUser.email || "Пользователь",
        review: text,
        reviewUpdatedAt: serverTimestamp()
      }, { merge: true });
      showToast(`Комментарий для фильма «${movie.title}» сохранён.`, "success", "success");
      return true;
    } catch (error) {
      showToast(getReadableError(error), "error", "info");
      return false;
    }
  }, [currentUser, movies, showToast, users]);

  const deleteReview = useCallback(async (movieId, userId) => {
    if (!currentUser) return false;
    if (!isAdmin && currentUser.uid !== userId) return false;
    try {
      const movie = movies.find((m) => m.id === movieId);
      const hasRating = Boolean(movie?.userRatings?.[userId]?.value);
      if (hasRating) {
        await updateDoc(doc(db, "movies", movieId, "ratings", userId), {
          review: deleteField(),
          reviewUpdatedAt: deleteField()
        });
      } else {
        await deleteDoc(doc(db, "movies", movieId, "ratings", userId));
      }
      showToast("Комментарий удалён.", "success", "delete");
      return true;
    } catch (error) {
      showToast(getReadableError(error), "error", "delete");
      return false;
    }
  }, [currentUser, isAdmin, movies, showToast]);

  const saveProfile = useCallback(async ({ displayName, email, photoURL }) => {
    if (!currentUser) return false;
    const nextEmail = email.trim().toLowerCase();
    if (!nextEmail) {
      showToast("Введите почту.", "error", "profile");
      return false;
    }

    try {
      const updates = {};
      if ((currentUser.displayName || "") !== displayName) updates.displayName = displayName;
      if ((currentUser.photoURL || "") !== photoURL) updates.photoURL = photoURL;
      if (Object.keys(updates).length) {
        await updateProfile(currentUser, updates);
      }
      if (!isAdmin && nextEmail !== (currentUser.email || "").trim().toLowerCase()) {
        await updateEmail(currentUser, nextEmail);
      }
      await setDoc(doc(db, "users", currentUser.uid), {
        email: currentUser.email || nextEmail,
        displayName: currentUser.displayName || displayName,
        photoURL: currentUser.photoURL || photoURL,
        active: true,
        updatedAt: serverTimestamp()
      }, { merge: true });
      await loadUsersFromFirestore(currentUser.uid);
      showToast("Профиль обновлён.", "success", "profile");
      return true;
    } catch (error) {
      showToast(getReadableError(error), "error", "profile");
      return false;
    }
  }, [currentUser, isAdmin, loadUsersFromFirestore, showToast]);

  const updateTmdbSettings = useCallback(async (patch) => {
    const next = { ...tmdbSettings, ...patch, tmdbLastProxyUsed: false };
    setTmdbSettings(next);
    if (!isAdmin) return;
    try {
      await setDoc(doc(db, ...SETTINGS_DOC_PATH), {
        tmdbLanguage: next.tmdbLanguage,
        tmdbPosterSize: next.tmdbPosterSize,
        tmdbAutoProxy: next.tmdbAutoProxy,
        tmdbUseProxy: next.tmdbUseProxy,
        tmdbProxyHost: next.tmdbProxyHost,
        updatedAt: serverTimestamp(),
        updatedBy: currentUser?.email || ""
      }, { merge: true });
      showToast("TMDB настройки сохранены в Firebase.", "success", "auth");
    } catch {
      showToast("Не удалось сохранить TMDB настройки в Firebase.", "error", "auth");
    }
  }, [currentUser, isAdmin, showToast, tmdbSettings]);

  const exportMoviesJson = useCallback(() => {
    if (!isAdmin) return;
    const payload = {
      exportedAt: new Date().toISOString(),
      count: movies.length,
      movies: movies.map((m) => ({
        id: m.id,
        title: m.title,
        originalTitle: m.originalTitle || "",
        tmdbId: m.tmdbId || "",
        status: m.status || "watched",
        year: m.year || "",
        watchedOn: m.watchedOn || "",
        genre: m.genre || "",
        director: m.director || "",
        runtime: m.runtime || "",
        poster: m.poster || "",
        notes: m.notes || "",
        createdBy: m.createdBy || "",
        createdByLabel: m.createdByLabel || "",
        averageRating: Number(getAverageRating(m).toFixed(2)),
        ratings: m.ratings || {}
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
    showToast(`Экспортировано фильмов: ${movies.length}.`, "success", "movieAdd");
  }, [isAdmin, movies, showToast]);

  const value = useMemo(() => ({
    currentUser,
    currentRole,
    isAdmin,
    authReady,
    users,
    movies,
    myLibrary,
    getPersonalLibraryEntry,
    setPersonalLibraryStatus,
    subscribeUserLibrary,
    tmdbSettings,
    setTmdbSettings,
    updateTmdbSettings,
    activeTab,
    setActiveTab,
    searchQuery,
    setSearchQuery,
    currentPage,
    setCurrentPage,
    pageSize,
    filterState,
    updateFilterState,
    resetFilters,
    toast,
    showToast,
    clearToast,
    authOpen,
    setAuthOpen,
    addMovieState,
    setAddMovieState,
    ratingMovieId,
    setRatingMovieId,
    selectedMovieId,
    openMoviePage,
    closeMoviePage,
    selectedProfileId,
    openProfilePage,
    closeProfilePage,
    selectedPersonId,
    openPersonPage,
    closePersonPage,
    selectedTmdbMovieId,
    openTmdbMoviePage,
    closeTmdbMoviePage,
    searchRoute,
    searchPageOpen,
    searchPageQuery,
    openSearchPage,
    updateSearchRoute,
    closeSearchPage,
    filterOpen,
    setFilterOpen,
    commandSearchOpen,
    setCommandSearchOpen,
    settingsState,
    setSettingsState,
    theme,
    setTheme,
    toggleTheme,
    signIn,
    logout,
    saveMovie,
    deleteMovie,
    clearAllMovies,
    markMovieWatched,
    refreshMovieFromTmdb,
    refreshAllMissingMoviesFromTmdb,
    saveRating,
    deleteRating,
    saveReview,
    deleteReview,
    saveProfile,
    exportMoviesJson
  }), [
    currentUser, currentRole, isAdmin, authReady, users, movies, myLibrary, getPersonalLibraryEntry, setPersonalLibraryStatus, subscribeUserLibrary, tmdbSettings, updateTmdbSettings,
    activeTab, setActiveTab, searchQuery, setSearchQuery, currentPage, filterState, updateFilterState,
    resetFilters, toast, showToast, clearToast, authOpen, addMovieState, ratingMovieId,
    selectedMovieId, openMoviePage, closeMoviePage, selectedProfileId, openProfilePage, closeProfilePage, selectedPersonId, openPersonPage, closePersonPage, selectedTmdbMovieId, openTmdbMoviePage, closeTmdbMoviePage, searchRoute, searchPageOpen, searchPageQuery, openSearchPage, updateSearchRoute, closeSearchPage, filterOpen, commandSearchOpen, settingsState, theme, setTheme, toggleTheme, signIn, logout, saveMovie, deleteMovie, clearAllMovies,
    markMovieWatched, refreshMovieFromTmdb, refreshAllMissingMoviesFromTmdb, saveRating, deleteRating, saveReview, deleteReview, saveProfile, exportMoviesJson
  ]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}

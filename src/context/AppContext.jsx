import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  ADMIN_EMAIL,
  SETTINGS_DOC_PATH,
  addDoc,
  auth,
  collection,
  db,
  deleteDoc,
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

const MOVIES_CACHE_KEY = "pidr-movies-cache-v1";
const THEME_STORAGE_KEY = "pidr-theme-v1";
const AppContext = createContext(null);

function parseMovieIdFromHash() {
  if (typeof window === "undefined") return null;
  const match = window.location.hash.match(/^#\/movie\/([^/?#]+)$/);
  return match ? decodeURIComponent(match[1]) : null;
}

function parseProfileIdFromHash() {
  if (typeof window === "undefined") return null;
  if (window.location.hash === "#/profile" || window.location.hash === "#/profile/") {
    return "me";
  }
  const match = window.location.hash.match(/^#\/profile\/([^/?#]+)$/);
  return match ? decodeURIComponent(match[1]) : null;
}

function parsePersonIdFromHash() {
  if (typeof window === "undefined") return null;
  const match = window.location.hash.match(/^#\/person\/([^/?#]+)$/);
  return match ? decodeURIComponent(match[1]) : null;
}

function loadMoviesFromCache() {
  try {
    const raw = localStorage.getItem(MOVIES_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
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
    // ignore
  }
}

export function AppProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [currentRole, setCurrentRole] = useState("guest");
  const [authReady, setAuthReady] = useState(false);
  const [users, setUsers] = useState([]);
  const [movies, setMovies] = useState(() => loadMoviesFromCache());
  const [tmdbSettings, setTmdbSettings] = useState({
    tmdbToken: "",
    tmdbLanguage: "ru-RU",
    tmdbPosterSize: "w500",
    tmdbAutoProxy: true,
    tmdbUseProxy: false,
    tmdbProxyHost: "",
    tmdbLastProxyUsed: false
  });

  const [activeTab, setActiveTabState] = useState("home");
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

  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(0);

  // Dialog states
  const [authOpen, setAuthOpen] = useState(false);
  const [addMovieState, setAddMovieState] = useState({ open: false, stage: "search" });
  const [editMovieId, setEditMovieId] = useState(null);
  const [ratingMovieId, setRatingMovieId] = useState(null);
  const [selectedMovieId, setSelectedMovieId] = useState(() => parseMovieIdFromHash());
  const [selectedProfileId, setSelectedProfileId] = useState(() => parseProfileIdFromHash());
  const [selectedPersonId, setSelectedPersonId] = useState(() => parsePersonIdFromHash());
  const [filterOpen, setFilterOpen] = useState(false);
  const [commandSearchOpen, setCommandSearchOpen] = useState(false);

  useEffect(() => {
    const handleHashChange = () => {
      setSelectedMovieId(parseMovieIdFromHash());
      setSelectedProfileId(parseProfileIdFromHash());
      setSelectedPersonId(parsePersonIdFromHash());
    };
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  const openMoviePage = useCallback((movieId) => {
    if (!movieId) return;
    const nextHash = `#/movie/${encodeURIComponent(movieId)}`;
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    } else {
      setSelectedMovieId(movieId);
      setSelectedProfileId(null);
      setSelectedPersonId(null);
    }
    const board = document.querySelector(".board");
    if (board) board.scrollTop = 0;
  }, []);

  const closeMoviePage = useCallback(() => {
    if (window.location.hash.startsWith("#/movie/")) {
      window.location.hash = "";
    }
    setSelectedMovieId(null);
  }, []);

  const openProfilePage = useCallback((userId = "") => {
    const nextHash = userId ? `#/profile/${encodeURIComponent(userId)}` : "#/profile";
    const nextProfileId = userId || "me";
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    } else {
      setSelectedProfileId(nextProfileId);
      setSelectedMovieId(null);
      setSelectedPersonId(null);
    }
    const board = document.querySelector(".board");
    if (board) board.scrollTop = 0;
  }, []);

  const closeProfilePage = useCallback(() => {
    if (window.location.hash.startsWith("#/profile")) {
      window.location.hash = "";
    }
    setSelectedProfileId(null);
  }, []);

  const openPersonPage = useCallback((personId) => {
    if (!personId) return;
    const nextHash = `#/person/${encodeURIComponent(personId)}`;
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    } else {
      setSelectedPersonId(String(personId));
      setSelectedMovieId(null);
      setSelectedProfileId(null);
    }
    const board = document.querySelector(".board");
    if (board) board.scrollTop = 0;
  }, []);

  const closePersonPage = useCallback(() => {
    if (window.location.hash.startsWith("#/person/")) {
      window.location.hash = "";
    }
    setSelectedPersonId(null);
  }, []);
  const [settingsState, setSettingsState] = useState({ open: false, section: "account" });
  const [theme, setThemeState] = useState(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      return saved === "light" || saved === "dark" || saved === "system" ? saved : "dark";
    } catch {
      return "dark";
    }
  });
  const [systemTheme, setSystemTheme] = useState(() => {
    if (typeof window !== "undefined" && window.matchMedia) {
      return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
    }
    return "dark";
  });

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return undefined;
    const media = window.matchMedia("(prefers-color-scheme: light)");
    const update = () => setSystemTheme(media.matches ? "light" : "dark");
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  const resolvedTheme = theme === "system" ? systemTheme : theme;

  const themeInitializedRef = useRef(false);
  const themeTimerRef = useRef(0);

  useEffect(() => {
    const root = document.documentElement;
    if (themeInitializedRef.current) {
      window.clearTimeout(themeTimerRef.current);
      root.classList.add("theme-transitioning");
      themeTimerRef.current = window.setTimeout(() => {
        root.classList.remove("theme-transitioning");
      }, 320);
    } else {
      themeInitializedRef.current = true;
    }

    root.dataset.theme = resolvedTheme;
    root.style.colorScheme = resolvedTheme;

    return () => {
      window.clearTimeout(themeTimerRef.current);
    };
  }, [resolvedTheme]);

  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const setTheme = useCallback((nextTheme) => {
    setThemeState(nextTheme === "light" || nextTheme === "system" ? nextTheme : "dark");
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      if (prev === "dark") return "light";
      if (prev === "light") return "system";
      return "dark";
    });
  }, []);

  const usersRef = useRef(users);
  usersRef.current = users;

  const isAdmin = currentRole === "admin";

  const clearToast = useCallback(() => {
    window.clearTimeout(toastTimerRef.current);
    setToast(null);
  }, []);

  const showToast = useCallback((message, type = "info", icon = "info") => {
    window.clearTimeout(toastTimerRef.current);
    if (!message) {
      setToast(null);
      return;
    }
    setToast({ id: Date.now(), message, type, icon });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, type === "error" ? 5200 : 2600);
  }, []);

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
          return patch ? { ...m, ratings: patch.ratings, userRatings: patch.userRatings } : m;
        })
      );
    };

    const subscribeRatings = (movieId) => {
      if (ratingUnsubs.has(movieId)) return;
      const unsub = onSnapshot(collection(db, "movies", movieId, "ratings"), (ratingsSnapshot) => {
        const ratings = {};
        const userRatings = {};
        ratingsSnapshot.forEach((ratingDoc) => {
          const ratingData = ratingDoc.data() || {};
          const value = Number(ratingData.value);
          if (Number.isNaN(value)) return;
          const userFromState = usersRef.current.find((u) => u.id === ratingDoc.id);
          const label = userFromState
            ? getUserLabel(userFromState)
            : (ratingData.userLabel || ratingData.userEmail || ratingDoc.id);
          ratings[label] = value;
          userRatings[ratingDoc.id] = { label, value };
        });

        pendingRatings.set(movieId, { ratings, userRatings });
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
              userRatings: existing?.userRatings || {}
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
      setEditMovieId(null);
      setRatingMovieId(null);
      showToast("Вы вышли из аккаунта.", "success", "logout");
    } catch (error) {
      showToast(getReadableError(error), "error", "logout");
    }
  }, [showToast]);

  const setActiveTab = useCallback((tab) => {
    setActiveTabState(tab === "planned" || tab === "watched" ? tab : "home");
    setCurrentPage(1);
  }, []);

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
  }, [currentUser, movies, showToast, users]);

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
      });
      showToast(`Оценка для фильма «${movie.title}» сохранена.`, "success", "rating");
      return true;
    } catch (error) {
      showToast(getReadableError(error), "error", "rating");
      return false;
    }
  }, [currentUser, movies, showToast, users]);

  const deleteRating = useCallback(async (movieId, userId) => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, "movies", movieId, "ratings", userId));
      showToast("Оценка удалена.", "success", "delete");
    } catch (error) {
      showToast(getReadableError(error), "error", "delete");
    }
  }, [isAdmin, showToast]);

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
    editMovieId,
    setEditMovieId,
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
    saveProfile,
    exportMoviesJson
  }), [
    currentUser, currentRole, isAdmin, authReady, users, movies, tmdbSettings, updateTmdbSettings,
    activeTab, setActiveTab, searchQuery, setSearchQuery, currentPage, filterState, updateFilterState,
    resetFilters, toast, showToast, clearToast, authOpen, addMovieState, editMovieId, ratingMovieId,
    selectedMovieId, openMoviePage, closeMoviePage, selectedProfileId, openProfilePage, closeProfilePage, selectedPersonId, openPersonPage, closePersonPage, filterOpen, commandSearchOpen, settingsState, theme, setTheme, toggleTheme, signIn, logout, saveMovie, deleteMovie, clearAllMovies,
    markMovieWatched, refreshMovieFromTmdb, refreshAllMissingMoviesFromTmdb, saveRating, deleteRating, saveProfile, exportMoviesJson
  ]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}

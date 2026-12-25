import { compareValues, getAverageRating, getUserLabel } from "./utils";

export function getDepartmentLabel(department) {
  switch (department) {
    case "Acting":
      return "Актёр";
    case "Directing":
      return "Режиссёр";
    case "Writing":
      return "Сценарист";
    case "Production":
      return "Продюсер";
    case "Camera":
      return "Оператор";
    case "Sound":
      return "Звук";
    case "Editing":
      return "Монтаж";
    case "Art":
      return "Художник";
    default:
      return department || "Кинематографист";
  }
}

export function getClubMovieMatchScore(movie, rawQuery, users = [], includeProposer = false) {
  const q = String(rawQuery || "").trim().toLocaleLowerCase("ru");
  if (!q) return 0;

  const title = String(movie?.title || "").toLocaleLowerCase("ru");
  const originalTitle = String(movie?.originalTitle || "").toLocaleLowerCase("ru");
  const director = String(movie?.director || "").toLocaleLowerCase("ru");
  const genre = String(movie?.genre || "").toLocaleLowerCase("ru");
  const year = String(movie?.year || "").toLocaleLowerCase("ru");
  const notes = String(movie?.notes || "").toLocaleLowerCase("ru");

  if (title === q) return 100;
  if (originalTitle && originalTitle === q) return 96;
  if (title.startsWith(q)) return 88;
  if (originalTitle && originalTitle.startsWith(q)) return 82;
  if (title.includes(q)) return 72;
  if (originalTitle && originalTitle.includes(q)) return 66;
  if (director && director.includes(q)) return 52;
  if (year && year === q) return 48;
  if (genre && genre.includes(q)) return 40;
  if (notes && notes.includes(q)) return 26;

  if (includeProposer && (movie?.createdBy || movie?.createdByLabel)) {
    const proposerUser = movie.createdBy ? users.find((u) => u.id === movie.createdBy) : null;
    const proposerLabel = (proposerUser ? getUserLabel(proposerUser) : movie.createdByLabel || "").toLocaleLowerCase("ru");
    if (proposerLabel && proposerLabel.includes(q)) return 20;
  }

  return 0;
}

export function searchClubMovies(
  movies,
  rawQuery,
  {
    statusFilter = "all",
    yearFilter = "",
    genreFilter = "",
    sortBy = "relevance",
    users = [],
    includeProposer = false
  } = {}
) {
  const q = String(rawQuery || "").trim();
  const cleanYear = String(yearFilter || "").replace(/\D+/g, "").slice(0, 4);
  const cleanGenre = String(genreFilter || "").trim().toLocaleLowerCase("ru");
  if (!q && !cleanGenre && cleanYear.length !== 4) return [];

  const matches = [];

  for (const movie of movies) {
    if (statusFilter === "watched" && movie.status === "planned") continue;
    if (statusFilter === "planned" && movie.status !== "planned") continue;
    if (cleanYear.length === 4 && String(movie.year || "").trim() !== cleanYear) continue;
    if (cleanGenre) {
      const movieGenre = String(movie.genre || "").toLocaleLowerCase("ru");
      if (!movieGenre.includes(cleanGenre)) continue;
    }

    const score = q ? getClubMovieMatchScore(movie, q, users, includeProposer) : 10;
    if (score > 0) {
      matches.push({ movie, score });
    }
  }

  matches.sort((a, b) => {
    if (sortBy === "year") {
      return compareValues(a.movie.year || "", b.movie.year || "") || b.score - a.score;
    }
    if (sortBy === "rating") {
      return (getAverageRating(b.movie) - getAverageRating(a.movie)) || b.score - a.score;
    }
    if (sortBy === "title") {
      return String(a.movie.title || "").localeCompare(String(b.movie.title || ""), "ru");
    }
    if (b.score !== a.score) return b.score - a.score;
    return (getAverageRating(b.movie) - getAverageRating(a.movie))
      || compareValues(a.movie.year || "", b.movie.year || "");
  });

  return matches.map((item) => item.movie);
}

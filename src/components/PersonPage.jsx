import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Calendar, ExternalLink, Film, MapPin, Star, User } from "lucide-react";
import { useApp } from "../context/AppContext";
import { fetchTmdbPersonPageData, resolveTmdbPosterUrl } from "../lib/tmdb";
import { formatDate, getAverageRating } from "../lib/utils";

function getDepartmentLabel(department) {
  switch (department) {
    case "Acting":
      return "Актёр";
    case "Directing":
      return "Режиссёр";
    case "Writing":
      return "Сценарист";
    case "Production":
      return "Продюсер";
    default:
      return department || "Кинематографист";
  }
}

function CreditTile({ credit, clubMovie, tmdbSettings, onOpenClubMovie }) {
  const [posterFailed, setPosterFailed] = useState(false);
  const posterUrl = credit.poster ? resolveTmdbPosterUrl(credit.poster, tmdbSettings) : "";
  const badgeScore = clubMovie
    ? clubMovie.status === "planned"
      ? "По плану"
      : getAverageRating(clubMovie).toFixed(1)
    : credit.voteAverage > 0
      ? credit.voteAverage.toFixed(1)
      : "";

  const content = (
    <>
      <div className={`poster-slot profile-movie-poster${!posterUrl || posterFailed ? " poster-placeholder" : ""}`}>
        {posterUrl && !posterFailed ? (
          <img
            src={posterUrl}
            alt={`Постер: ${credit.title}`}
            loading="lazy"
            onError={() => setPosterFailed(true)}
          />
        ) : (
          <Film size={26} aria-hidden="true" />
        )}
        {badgeScore ? (
          <span className={`profile-movie-badge${clubMovie && clubMovie.status !== "planned" ? " is-accent" : ""}`}>
            {badgeScore !== "По плану" ? <Star size={11} fill="currentColor" aria-hidden="true" /> : null}
            <span>{badgeScore}</span>
          </span>
        ) : null}
        {clubMovie ? <span className="person-club-tag">В клубе</span> : null}
      </div>
      <div className="profile-movie-meta">
        <strong title={credit.title}>{credit.title}</strong>
        <span>{[credit.year, credit.role].filter(Boolean).join(" • ") || "Фильм"}</span>
      </div>
    </>
  );

  if (clubMovie) {
    return (
      <button className="profile-movie-tile" type="button" onClick={() => onOpenClubMovie(clubMovie.id)}>
        {content}
      </button>
    );
  }

  return (
    <a
      className="profile-movie-tile person-credit-link"
      href={`https://www.themoviedb.org/movie/${encodeURIComponent(credit.tmdbId)}`}
      target="_blank"
      rel="noopener noreferrer"
    >
      {content}
    </a>
  );
}

export function PersonPage() {
  const {
    movies,
    tmdbSettings,
    setTmdbSettings,
    selectedPersonId,
    closePersonPage,
    openMoviePage
  } = useApp();

  const [person, setPerson] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showAllCast, setShowAllCast] = useState(false);

  useEffect(() => {
    setPerson(null);
    setError("");
    setShowAllCast(false);

    if (!selectedPersonId) {
      setLoading(false);
      return undefined;
    }

    if (!tmdbSettings?.tmdbToken) {
      setLoading(false);
      setError("Для просмотра страницы персоны нужен токен TMDB в настройках.");
      return undefined;
    }

    let cancelled = false;
    setLoading(true);
    const onProxy = (usedProxy) => setTmdbSettings((prev) => ({ ...prev, tmdbLastProxyUsed: usedProxy }));

    (async () => {
      try {
        const data = await fetchTmdbPersonPageData(selectedPersonId, tmdbSettings, onProxy);
        if (!cancelled) {
          if (data) setPerson(data);
          else setError("Информация не найдена.");
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Не удалось загрузить данные из TMDB.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedPersonId, tmdbSettings?.tmdbToken, tmdbSettings?.tmdbLanguage, setTmdbSettings]);

  const clubMoviesByTmdbId = useMemo(() => {
    const map = new Map();
    for (const movie of movies) {
      if (movie.tmdbId) map.set(String(movie.tmdbId), movie);
    }
    return map;
  }, [movies]);

  const clubAppearances = useMemo(() => {
    if (!person) return [];
    const seen = new Set();
    const list = [];

    for (const credit of [...person.crewCredits, ...person.castCredits]) {
      const clubMovie = clubMoviesByTmdbId.get(credit.tmdbId);
      if (clubMovie && !seen.has(clubMovie.id)) {
        seen.add(clubMovie.id);
        list.push({ movie: clubMovie, role: credit.role });
      }
    }

    if (person.name) {
      const lowerName = person.name.toLocaleLowerCase("ru");
      for (const movie of movies) {
        if (seen.has(movie.id) || !movie.director) continue;
        const dirs = movie.director.split(",").map((d) => d.trim().toLocaleLowerCase("ru"));
        if (dirs.includes(lowerName)) {
          seen.add(movie.id);
          list.push({ movie, role: "Режиссёр" });
        }
      }
    }

    return list;
  }, [person, movies, clubMoviesByTmdbId]);

  if (loading) {
    return (
      <main className="board profile-board">
        <div className="profile-page-wrap">
          <div className="profile-topbar">
            <button className="movie-back-pill" type="button" onClick={closePersonPage}>
              <ArrowLeft size={16} aria-hidden="true" />
              <span>Назад к списку</span>
            </button>
          </div>
          <div className="empty-state movie-not-found">
            <h3>Загрузка профиля...</h3>
            <p>Получаем фильмографию и данные из TMDB.</p>
          </div>
        </div>
      </main>
    );
  }

  if (error || !person) {
    return (
      <main className="board profile-board">
        <div className="profile-page-wrap">
          <div className="profile-topbar">
            <button className="movie-back-pill" type="button" onClick={closePersonPage}>
              <ArrowLeft size={16} aria-hidden="true" />
              <span>Назад к списку</span>
            </button>
          </div>
          <div className="empty-state movie-not-found">
            <h3>Не удалось открыть страницу</h3>
            <p>{error || "Персона не найдена."}</p>
            <button className="button button-primary" type="button" onClick={closePersonPage}>
              Вернуться к коллекции
            </button>
          </div>
        </div>
      </main>
    );
  }

  const birthLabel = person.birthday
    ? person.deathday
      ? `${formatDate(person.birthday)} — ${formatDate(person.deathday)}`
      : formatDate(person.birthday)
    : "";

  const visibleCast = showAllCast ? person.castCredits : person.castCredits.slice(0, 18);

  return (
    <main className="board profile-board">
      <div className="profile-page-wrap">
        <div className="profile-topbar">
          <button className="movie-back-pill" type="button" onClick={closePersonPage}>
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Назад к списку</span>
          </button>
          <a
            className="movie-action-pill"
            href={`https://www.themoviedb.org/person/${encodeURIComponent(person.id)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span>TMDB</span>
            <ExternalLink size={14} aria-hidden="true" />
          </a>
        </div>

        <section className="person-hero">
          <div className={`poster-slot person-hero-photo${!person.profile ? " poster-placeholder" : ""}`}>
            {person.profile ? (
              <img src={person.profile} alt={person.name} />
            ) : (
              <User size={44} aria-hidden="true" />
            )}
          </div>

          <div className="person-hero-info">
            <div className="profile-hero-title-row">
              <h1 className="profile-hero-name">{person.name}</h1>
              <span className="profile-role-badge">{getDepartmentLabel(person.knownForDepartment)}</span>
            </div>

            <div className="person-hero-facts">
              {birthLabel ? (
                <span className="person-hero-fact">
                  <Calendar size={14} aria-hidden="true" />
                  <span>{birthLabel}</span>
                </span>
              ) : null}
              {person.placeOfBirth ? (
                <span className="person-hero-fact">
                  <MapPin size={14} aria-hidden="true" />
                  <span>{person.placeOfBirth}</span>
                </span>
              ) : null}
            </div>

            {person.biography ? (
              <p className="person-hero-bio">{person.biography}</p>
            ) : null}
          </div>
        </section>

        {clubAppearances.length ? (
          <section className="profile-section">
            <div className="movie-section-head">
              <h2 className="movie-section-title">В коллекции клуба</h2>
              <span className="movie-section-count">{clubAppearances.length}</span>
            </div>
            <div className="profile-movies-grid">
              {clubAppearances.map(({ movie, role }) => (
                <CreditTile
                  key={`club-${movie.id}`}
                  credit={{
                    tmdbId: movie.tmdbId || movie.id,
                    title: movie.title,
                    year: movie.year,
                    role,
                    poster: movie.poster,
                    voteAverage: 0
                  }}
                  clubMovie={movie}
                  tmdbSettings={tmdbSettings}
                  onOpenClubMovie={openMoviePage}
                />
              ))}
            </div>
          </section>
        ) : null}

        {person.crewCredits.length ? (
          <section className="profile-section">
            <div className="movie-section-head">
              <h2 className="movie-section-title">Режиссёрские работы</h2>
              <span className="movie-section-count">{person.crewCredits.length}</span>
            </div>
            <div className="profile-movies-grid">
              {person.crewCredits.slice(0, 18).map((credit) => (
                <CreditTile
                  key={`crew-${credit.tmdbId}`}
                  credit={credit}
                  clubMovie={clubMoviesByTmdbId.get(credit.tmdbId) || null}
                  tmdbSettings={tmdbSettings}
                  onOpenClubMovie={openMoviePage}
                />
              ))}
            </div>
          </section>
        ) : null}

        {person.castCredits.length ? (
          <section className="profile-section">
            <div className="movie-section-head">
              <h2 className="movie-section-title">Актёрские работы</h2>
              <span className="movie-section-count">{person.castCredits.length}</span>
            </div>
            <div className="profile-movies-grid">
              {visibleCast.map((credit) => (
                <CreditTile
                  key={`cast-${credit.tmdbId}`}
                  credit={credit}
                  clubMovie={clubMoviesByTmdbId.get(credit.tmdbId) || null}
                  tmdbSettings={tmdbSettings}
                  onOpenClubMovie={openMoviePage}
                />
              ))}
            </div>
            {person.castCredits.length > 18 ? (
              <div className="person-more-wrap">
                <button
                  className="movie-action-pill"
                  type="button"
                  onClick={() => setShowAllCast((prev) => !prev)}
                >
                  {showAllCast ? "Свернуть" : `Показать все (${person.castCredits.length})`}
                </button>
              </div>
            ) : null}
          </section>
        ) : null}
      </div>
    </main>
  );
}

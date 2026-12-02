import { useEffect, useMemo, useState } from "react";
import { Calendar, MapPin, Star, User } from "lucide-react";
import { useApp } from "../context/AppContext";
import { fetchTmdbPersonPageData } from "../lib/tmdb";
import { formatDate, getAverageRating, getRatingToneClass } from "../lib/utils";
import { PosterSlot } from "./PosterSlot";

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
  const numericRating = clubMovie
    ? (clubMovie.status === "planned" ? 0 : getAverageRating(clubMovie))
    : (credit.voteAverage > 0 ? credit.voteAverage : 0);
  const badgeScore = clubMovie
    ? (clubMovie.status === "planned" ? "К просмотру" : numericRating.toFixed(1))
    : (credit.voteAverage > 0 ? credit.voteAverage.toFixed(1) : "");

  const content = (
    <>
      <PosterSlot
        poster={credit.poster}
        tmdbSettings={tmdbSettings}
        alt={`Постер: ${credit.title}`}
        className="profile-movie-poster"
      >
        {badgeScore ? (
          <span className={`profile-movie-badge ${numericRating > 0 ? getRatingToneClass(numericRating) : ""}`}>
            {badgeScore !== "К просмотру" ? <Star size={11} fill="currentColor" aria-hidden="true" /> : null}
            <span>{badgeScore}</span>
          </span>
        ) : null}
        {clubMovie ? <span className="person-club-tag">В клубе</span> : null}
      </PosterSlot>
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
  const [bioExpanded, setBioExpanded] = useState(false);

  useEffect(() => {
    setPerson(null);
    setError("");
    setShowAllCast(false);
    setBioExpanded(false);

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
  const heroBackdropUrl = person.profile || "";
  const isLongBio = Boolean(person.biography && person.biography.length > 260);
  const departmentLabel = getDepartmentLabel(person.knownForDepartment);

  return (
    <main className="board profile-board profile-board-bleed">
      <div className="profile-page-wrap">
        <section className="profile-hero-bleed">
          {heroBackdropUrl ? (
            <div
              className="profile-hero-backdrop"
              style={{ backgroundImage: `url("${heroBackdropUrl.replace(/"/g, '\\"')}")` }}
              aria-hidden="true"
            />
          ) : null}
          <div className="profile-hero-ambient" aria-hidden="true" />
          <div className="profile-hero-scrim" aria-hidden="true" />

          <div className="profile-hero-inner">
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
                  <span className="profile-role-badge">{departmentLabel}</span>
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
                  <div className="person-hero-bio-wrap">
                    <p className={`person-hero-bio${bioExpanded ? " is-expanded" : ""}`}>
                      {person.biography}
                    </p>
                    {isLongBio ? (
                      <button
                        type="button"
                        className="person-bio-toggle"
                        onClick={() => setBioExpanded((prev) => !prev)}
                      >
                        {bioExpanded ? "Свернуть" : "Читать полностью"}
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </section>
          </div>
        </section>

        <div className="profile-body-wrap">
        <section className="profile-stats-grid" aria-label="Статистика персоны">
          <div className="profile-stat-card">
            <span className="profile-stat-label">В коллекции клуба</span>
            <strong className="profile-stat-value">{clubAppearances.length}</strong>
          </div>
          <div className="profile-stat-card">
            <span className="profile-stat-label">Актёрских работ</span>
            <strong className="profile-stat-value">{person.castCredits.length}</strong>
          </div>
          <div className="profile-stat-card">
            <span className="profile-stat-label">Режиссёрских работ</span>
            <strong className="profile-stat-value">{person.crewCredits.length}</strong>
          </div>
          <div className="profile-stat-card">
            <span className="profile-stat-label">Основное амплуа</span>
            <strong className="profile-stat-value profile-stat-genre">{departmentLabel}</strong>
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
      </div>
    </main>
  );
}

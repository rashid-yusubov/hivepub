import { describe, expect, it } from "vitest";
import {
  buildLibraryEntryPayload,
  buildUnifiedUserLibrary,
  computeWatchStats,
  formatTotalWatchTime,
  getLibraryEntryKey,
  sanitizeLibraryPoster
} from "../library";

describe("personal library helpers", () => {
  it("builds deterministic entry keys preferring tmdbId", () => {
    expect(getLibraryEntryKey({ tmdbId: "550", movieId: "abc" })).toBe("tmdb_550");
    expect(getLibraryEntryKey({ movieId: "abc" })).toBe("movie_abc");
    expect(getLibraryEntryKey({})).toBe("");
  });

  it("strips data URL posters when building Firestore library payloads", () => {
    expect(sanitizeLibraryPoster("data:image/png;base64,abc")).toBe("");
    expect(sanitizeLibraryPoster("/poster.jpg")).toBe("/poster.jpg");
    expect(sanitizeLibraryPoster("https://example.com/a.jpg")).toBe("https://example.com/a.jpg");
  });

  it("builds normalized library payloads", () => {
    const payload = buildLibraryEntryPayload({
      tmdbMovie: { id: 550, title: "Бойцовский клуб", year: "1999", runtime: "139", genre: "драма, триллер" },
      status: "watched",
      watchedAt: "2026-12-25"
    });
    expect(payload).toMatchObject({
      entryKey: "tmdb_550",
      tmdbId: "550",
      title: "Бойцовский клуб",
      year: "1999",
      runtime: "139",
      status: "watched",
      watchedAt: "2026-12-25"
    });
  });

  it("merges personal library and rated club movies as one source without duplicates", () => {
    const libraryEntries = [
      {
        entryKey: "tmdb_550",
        tmdbId: "550",
        movieId: "",
        title: "Бойцовский клуб",
        year: "1999",
        genre: "",
        runtime: "",
        poster: "",
        status: "planned",
        watchedAt: "2026-12-25"
      },
      {
        entryKey: "tmdb_680",
        tmdbId: "680",
        movieId: "",
        title: "Криминальное чтиво",
        year: "1994",
        genre: "криминал",
        runtime: "154",
        status: "planned",
        watchedAt: ""
      }
    ];
    const movies = [
      {
        id: "m1",
        tmdbId: "550",
        title: "Бойцовский клуб",
        year: "1999",
        genre: "драма, триллер",
        runtime: "139",
        poster: "data:image/jpeg;base64,abc",
        status: "watched",
        watchedOn: "2026-08-20",
        userRatings: { u1: { value: 9 } }
      },
      {
        id: "m2",
        tmdbId: "",
        title: "ДМБ",
        year: "2000",
        genre: "комедия",
        runtime: "85",
        poster: "https://example.com/dmb.jpg",
        status: "watched",
        watchedOn: "2026-08-21",
        userRatings: { u1: { value: 8 } }
      },
      {
        id: "m3",
        tmdbId: "100",
        title: "В планах клуба",
        status: "planned",
        createdBy: "u1",
        userRatings: { u1: { value: 7 } }
      },
      {
        id: "m4",
        tmdbId: "200",
        title: "Чужой план",
        status: "planned",
        createdBy: "u2"
      }
    ];

    const unified = buildUnifiedUserLibrary({ libraryEntries, movies, uid: "u1" });
    expect(unified).toHaveLength(4);

    const fightClub = unified.find((e) => e.tmdbId === "550");
    expect(fightClub).toMatchObject({
      status: "watched",
      movieId: "m1",
      genre: "драма, триллер",
      runtime: "139",
      poster: "data:image/jpeg;base64,abc",
      watchedAt: "2026-08-20",
      myRating: 9,
      source: "library"
    });

    const dmb = unified.find((e) => e.movieId === "m2");
    expect(dmb).toMatchObject({
      status: "watched",
      myRating: 8,
      source: "club-rating"
    });

    const ownPlanned = unified.find((e) => e.movieId === "m3");
    expect(ownPlanned).toMatchObject({
      status: "planned",
      myRating: 0,
      source: "club-planned"
    });

    const pulp = unified.find((e) => e.tmdbId === "680");
    expect(pulp.status).toBe("planned");
  });

  it("computes watch stats and formats total time", () => {
    const stats = computeWatchStats([
      { status: "watched", runtime: "120", genre: "драма, триллер", watchedAt: "2026-12-20" },
      { status: "watched", runtime: "90", genre: "драма", watchedAt: "2026-12-21" },
      { status: "planned", runtime: "150", genre: "фантастика", watchedAt: "" }
    ]);
    expect(stats.total).toBe(3);
    expect(stats.watchedCount).toBe(2);
    expect(stats.plannedCount).toBe(1);
    expect(stats.totalMinutes).toBe(210);
    expect(stats.topGenres[0]).toMatchObject({ name: "драма", count: 2 });

    expect(formatTotalWatchTime(0)).toBe("0 мин");
    expect(formatTotalWatchTime(210)).toBe("3 ч 30 мин");
    expect(formatTotalWatchTime(60 * 24 * 2 + 120)).toBe("2 д 2 ч");
  });
});

import { describe, expect, it } from "vitest";
import { getClubMovieMatchScore, getDepartmentLabel, searchClubMovies } from "../search";
import { buildSearchHash, buildTabHash, parseSearchRouteFromHash, parseTabFromHash, parseTmdbMovieIdFromHash } from "../moviesCache";

const sampleMovies = [
  {
    id: "1",
    title: "Интерстеллар",
    originalTitle: "Interstellar",
    director: "Кристофер Нолан",
    genre: "фантастика, драма",
    year: "2014",
    status: "watched",
    ratings: { u1: 9.5 }
  },
  {
    id: "2",
    title: "Начало",
    originalTitle: "Inception",
    director: "Кристофер Нолан",
    genre: "триллер, фантастика",
    year: "2010",
    status: "planned",
    createdBy: "u1",
    createdByLabel: "Алексей",
    ratings: {}
  },
  {
    id: "3",
    title: "Интервью с вампиром",
    originalTitle: "Interview with the Vampire",
    director: "Нил Джордан",
    genre: "драма, ужасы",
    year: "1994",
    status: "watched",
    ratings: { u1: 8 }
  }
];

describe("search helpers", () => {
  it("maps TMDB departments to Russian labels", () => {
    expect(getDepartmentLabel("Acting")).toBe("Актёр");
    expect(getDepartmentLabel("Directing")).toBe("Режиссёр");
    expect(getDepartmentLabel("")).toBe("Кинематографист");
  });

  it("ranks exact and prefix title matches higher than metadata matches", () => {
    expect(getClubMovieMatchScore(sampleMovies[0], "интерстеллар")).toBe(100);
    expect(getClubMovieMatchScore(sampleMovies[0], "интер")).toBeGreaterThan(
      getClubMovieMatchScore(sampleMovies[0], "нолан")
    );
    expect(getClubMovieMatchScore(sampleMovies[0], "interstellar")).toBe(96);
    expect(getClubMovieMatchScore(sampleMovies[1], "алексей", [], false)).toBe(0);
    expect(getClubMovieMatchScore(sampleMovies[1], "алексей", [], true)).toBeGreaterThan(0);
  });

  it("filters and sorts club movies", () => {
    expect(searchClubMovies(sampleMovies, "нолан").map((m) => m.id)).toEqual(["1", "2"]);
    expect(
      searchClubMovies(sampleMovies, "нолан", { statusFilter: "planned" }).map((m) => m.id)
    ).toEqual(["2"]);
    expect(
      searchClubMovies(sampleMovies, "нолан", { yearFilter: "2014" }).map((m) => m.id)
    ).toEqual(["1"]);
    expect(
      searchClubMovies(sampleMovies, "интер", { sortBy: "year" }).map((m) => m.id)
    ).toEqual(["1", "3"]);
    expect(
      searchClubMovies(sampleMovies, "", { genreFilter: "триллер" }).map((m) => m.id)
    ).toEqual(["2"]);
    expect(searchClubMovies(sampleMovies, "   ")).toEqual([]);
  });
});

describe("hash routing helpers", () => {
  it("parses search and tab hash routes safely when window is undefined", () => {
    expect(parseTabFromHash()).toBe("home");
    expect(parseTmdbMovieIdFromHash()).toBeNull();
    expect(buildTabHash("home")).toBe("#/");
    expect(buildTabHash("ratings")).toBe("#/ratings");
    expect(buildTabHash("watched")).toBe("#/watched");
    expect(buildTabHash("planned")).toBe("#/planned");
    expect(parseSearchRouteFromHash()).toEqual({
      open: false,
      query: "",
      genreId: "",
      preset: "",
      year: "",
      scope: "all",
      status: "all",
      sort: "relevance",
      discoverSort: "popularity.desc"
    });
  });

  it("builds search hash strings with genre, preset, query, year, and scope params", () => {
    expect(buildSearchHash()).toBe("#/search");
    expect(buildSearchHash({ genreId: "18" })).toBe("#/search?genre=18");
    expect(buildSearchHash({ preset: "trending" })).toBe("#/search?preset=trending");
    expect(buildSearchHash({ preset: "people" })).toBe("#/search?preset=people");
    expect(buildSearchHash({ preset: "members" })).toBe("#/search?preset=members");
    expect(buildSearchHash({ query: "нолан", genreId: "878", year: "2014", scope: "tmdb" })).toBe(
      "#/search?q=%D0%BD%D0%BE%D0%BB%D0%B0%D0%BD&genre=878&year=2014&scope=tmdb"
    );
  });
});

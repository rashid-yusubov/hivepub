import { describe, expect, it } from "vitest";
import {
  clampRating,
  formatRuntime,
  getAllRatings,
  getAverageRating,
  getMaskedUserInfo,
  getRatingToneClass,
  getUserInitial,
  getUserLabel,
  normalizeMovieTitle,
  sanitizeYearInput
} from "../utils";

describe("ratings helpers", () => {
  it("calculates all ratings and average rating", () => {
    const movie = { ratings: { u1: 8, u2: "7.5", u3: "bad" } };
    expect(getAllRatings(movie)).toEqual([8, 7.5]);
    expect(getAverageRating(movie)).toBe(7.75);
    expect(getAverageRating({ ratings: {} })).toBe(0);
  });

  it("clamps ratings to 0.5..10 in 0.5 steps", () => {
    expect(clampRating(0)).toBe(0);
    expect(clampRating(-2)).toBe(0);
    expect(clampRating(0.5)).toBe(0.5);
    expect(clampRating(12)).toBe(10);
    expect(clampRating(7.5)).toBe(7.5);
    expect(clampRating(7.3)).toBe(0);
  });

  it("maps rating values to color tone classes", () => {
    expect(getRatingToneClass(0)).toBe("");
    expect(getRatingToneClass(4.5)).toBe("rating-tone-low");
    expect(getRatingToneClass(5)).toBe("rating-tone-mid");
    expect(getRatingToneClass(6.9)).toBe("rating-tone-mid");
    expect(getRatingToneClass(7)).toBe("rating-tone-green");
    expect(getRatingToneClass(8.9)).toBe("rating-tone-green");
    expect(getRatingToneClass(9)).toBe("rating-tone-gold");
  });
});

describe("formatting and masking helpers", () => {
  it("normalizes titles and sanitizes year input", () => {
    expect(normalizeMovieTitle("  Гражданин   Кейн! ")).toBe("гражданин кейн!");
    expect(sanitizeYearInput("20a24b")).toBe("2024");
  });

  it("formats runtime in hours and minutes", () => {
    expect(formatRuntime(149)).toBe("2 ч 29 мин");
    expect(formatRuntime(45)).toBe("45 мин");
    expect(formatRuntime(0)).toBe("");
  });

  it("resolves user label and initial", () => {
    expect(getUserLabel({ displayName: "Рашид", email: "r@example.com" })).toBe("Рашид");
    expect(getUserLabel({ email: "r@example.com" })).toBe("r@example.com");
    expect(getUserInitial({ displayName: "рашид" })).toBe("Р");
  });

  it("masks user info for guests and reveals for signed-in users", () => {
    const user = { displayName: "Степан Фролов", email: "s@example.com" };
    expect(getMaskedUserInfo(false, user, "fallback")).toEqual({
      label: "Участник клуба",
      avatarUser: { displayName: "Участник клуба" }
    });
    expect(getMaskedUserInfo(true, user, "fallback")).toEqual({
      label: "Степан Фролов",
      avatarUser: user
    });
  });
});

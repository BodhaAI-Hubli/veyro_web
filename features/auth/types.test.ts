import { describe, expect, it } from "vitest";
import { HANDLE_PATTERN, USERNAME_PATTERN } from "./types";

describe("features/auth/types validation patterns", () => {
  it("validates usernames matching ^[a-z0-9_]+$", () => {
    expect(USERNAME_PATTERN.test("alice_creator")).toBe(true);
    expect(USERNAME_PATTERN.test("user_123")).toBe(true);
    expect(USERNAME_PATTERN.test("Alice")).toBe(false);
    expect(USERNAME_PATTERN.test("user-name")).toBe(false);
    expect(USERNAME_PATTERN.test("")).toBe(false);
  });

  it("validates channel handles matching ^[a-z0-9._-]{3,30}$", () => {
    expect(HANDLE_PATTERN.test("veyro.studio-1")).toBe(true);
    expect(HANDLE_PATTERN.test("abc")).toBe(true);
    expect(HANDLE_PATTERN.test("ab")).toBe(false);
    expect(HANDLE_PATTERN.test("InvalidHandle")).toBe(false);
    expect(HANDLE_PATTERN.test("a".repeat(31))).toBe(false);
  });
});

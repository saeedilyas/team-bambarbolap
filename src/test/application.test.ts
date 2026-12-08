import { describe, expect, it } from "vitest";

import { applicationSchema } from "@/lib/application";

const valid = {
  full_name: "Test Player",
  email: "player@example.com",
  discord: "player#1234",
  age: "19",
  country: "Pakistan",
  main_game: "Counter-Strike 2",
  rank: "",
  hours_per_week: "12",
  steam_profile: "",
  previous_teams: "",
  has_microphone: "yes",
  message: "I would love to join the team.",
};

describe("join application rules", () => {
  it("accepts a complete application and turns numbers into numbers", () => {
    const result = applicationSchema.safeParse(valid);
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.age).toBe(19);
  });

  it("rejects an invalid email address", () => {
    expect(applicationSchema.safeParse({ ...valid, email: "not-an-email" }).success).toBe(false);
  });

  it("rejects applicants younger than 13", () => {
    expect(applicationSchema.safeParse({ ...valid, age: "12" }).success).toBe(false);
  });

  it("requires a yes or no answer about the microphone and stores it as true or false", () => {
    expect(applicationSchema.safeParse({ ...valid, has_microphone: "" }).success).toBe(false);
    const no = applicationSchema.safeParse({ ...valid, has_microphone: "no" });
    expect(no.success && no.data.has_microphone).toBe(false);
  });

  it("accepts an empty Steam link or a Steam profile link, and rejects other links", () => {
    const ok = { ...valid, steam_profile: "https://steamcommunity.com/id/player" };
    expect(applicationSchema.safeParse(ok).success).toBe(true);
    const bad = { ...valid, steam_profile: "https://example.com/player" };
    expect(applicationSchema.safeParse(bad).success).toBe(false);
  });

  it("rejects a message that is too short", () => {
    expect(applicationSchema.safeParse({ ...valid, message: "hi" }).success).toBe(false);
  });
});

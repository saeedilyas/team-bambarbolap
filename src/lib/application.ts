import { z } from "zod";

// Rules for an Apply to Join the Team submission; the database enforces the same limits.
export const applicationSchema = z.object({
  full_name: z.string().trim().min(2, "Enter your name").max(80, "Name is too long"),
  email: z.string().trim().email("Enter a valid email address").max(160, "Email is too long"),
  discord: z.string().trim().min(2, "Enter your Discord username").max(60, "Too long"),
  age: z.coerce
    .number({ message: "Enter your age" })
    .int("Enter a whole number")
    .min(13, "You must be at least 13 to apply")
    .max(99, "Enter a valid age"),
  country: z.string().trim().min(2, "Enter your country").max(60, "Too long"),
  main_game: z.string().trim().min(2, "Pick your main game").max(60, "Too long"),
  rank: z.string().trim().max(60, "Too long"),
  hours_per_week: z.coerce
    .number({ message: "Enter your weekly hours" })
    .int("Enter a whole number")
    .min(1, "Enter at least 1 hour")
    .max(120, "Enter a realistic number"),
  steam_profile: z
    .string()
    .trim()
    .max(200, "Link is too long")
    .refine(
      (v) => v === "" || /^https:\/\/(www\.)?steamcommunity\.com\/.+/i.test(v),
      "Paste a link that starts with https://steamcommunity.com/",
    ),
  previous_teams: z.string().trim().max(300, "Keep it under 300 characters"),
  has_microphone: z
    .enum(["yes", "no"], { message: "Choose yes or no" })
    .transform((v) => v === "yes"),
  message: z
    .string()
    .trim()
    .min(10, "Tell us a little more (at least 10 characters)")
    .max(1000, "Keep it under 1000 characters"),
});

export type ApplicationInput = z.infer<typeof applicationSchema>;
export type ApplicationStatus = "pending" | "accepted" | "rejected";

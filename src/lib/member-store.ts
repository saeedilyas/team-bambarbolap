import { createServerFn } from "@tanstack/react-start";

import type { MemberDiscordLink } from "@/lib/discord-profile";
import type { SteamProfileSummary } from "@/lib/steam";

export type GlobalMemberProfileData = {
  slug: string;
  discord?: MemberDiscordLink | undefined;
  steam?: SteamProfileSummary | undefined;
  quote?: string | undefined;
  updatedAt: string;
};

export type GlobalMemberProfilesMap = Record<string, GlobalMemberProfileData>;

const KV_KEY = "bambarbola:member_profiles:v1";

// In-memory fallback when neither Redis/KV nor a writable disk is available.
const memoryStore: GlobalMemberProfilesMap = {};

function getKvConfig(): { url: string; token: string } | null {
  if (typeof process === "undefined") return null;
  const url =
    process.env["KV_REST_API_URL"] || process.env["UPSTASH_REDIS_REST_URL"];
  const token =
    process.env["KV_REST_API_TOKEN"] || process.env["UPSTASH_REDIS_REST_TOKEN"];
  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ""), token };
}

async function readStore(): Promise<GlobalMemberProfilesMap> {
  // 1. Try Supabase `member_profiles` table if configured
  const sbUrl = typeof process !== "undefined" ? (process.env["SUPABASE_URL"] || process.env["VITE_SUPABASE_URL"]) : undefined;
  const sbKey = typeof process !== "undefined" ? (process.env["SUPABASE_PUBLISHABLE_KEY"] || process.env["VITE_SUPABASE_PUBLISHABLE_KEY"]) : undefined;
  if (sbUrl && sbKey) {
    try {
      const res = await fetch(`${sbUrl.replace(/\/+$/, "")}/rest/v1/member_profiles?select=*`, {
        headers: { apikey: sbKey, Authorization: `Bearer ${sbKey}` },
      });
      if (res.ok) {
        const rows = (await res.json()) as Array<{
          slug: string;
          discord?: MemberDiscordLink | null;
          steam?: SteamProfileSummary | null;
          quote?: string | null;
          updated_at?: string;
        }>;
        const map: GlobalMemberProfilesMap = {};
        for (const r of rows) {
          map[r.slug] = {
            slug: r.slug,
            ...(r.discord ? { discord: r.discord } : {}),
            ...(r.steam ? { steam: r.steam } : {}),
            ...(r.quote !== null && r.quote !== undefined ? { quote: r.quote } : {}),
            updatedAt: r.updated_at ?? new Date().toISOString(),
          };
        }
        Object.assign(memoryStore, map);
        return { ...memoryStore };
      }
    } catch {
      // Fall through to KV / disk / memory.
    }
  }

  const kv = getKvConfig();
  if (kv) {
    try {
      const res = await fetch(`${kv.url}/get/${encodeURIComponent(KV_KEY)}`, {
        headers: { Authorization: `Bearer ${kv.token}` },
      });
      if (res.ok) {
        const json = (await res.json()) as { result?: string | GlobalMemberProfilesMap | null };
        if (typeof json.result === "string") {
          const parsed = JSON.parse(json.result) as GlobalMemberProfilesMap;
          Object.assign(memoryStore, parsed);
          return { ...memoryStore };
        }
        if (json.result && typeof json.result === "object") {
          Object.assign(memoryStore, json.result);
          return { ...memoryStore };
        }
      }
    } catch {
      // Fall through to disk/memory fallback.
    }
  }

  try {
    const fs = await import("node:fs/promises");
    const path = await import("node:path");
    const filePath = path.resolve(process.cwd(), "data", "member-profiles.json");
    const raw = await fs.readFile(filePath, "utf-8");
    const parsed = JSON.parse(raw) as GlobalMemberProfilesMap;
    Object.assign(memoryStore, parsed);
    return { ...memoryStore };
  } catch {
    return { ...memoryStore };
  }
}

async function writeStore(next: GlobalMemberProfilesMap, changedSlug?: string): Promise<void> {
  Object.assign(memoryStore, next);

  // 1. Try Supabase `member_profiles` table if configured
  const sbUrl = typeof process !== "undefined" ? (process.env["SUPABASE_URL"] || process.env["VITE_SUPABASE_URL"]) : undefined;
  const sbKey = typeof process !== "undefined" ? (process.env["SUPABASE_PUBLISHABLE_KEY"] || process.env["VITE_SUPABASE_PUBLISHABLE_KEY"]) : undefined;
  if (sbUrl && sbKey && changedSlug && next[changedSlug]) {
    const entry = next[changedSlug]!;
    try {
      await fetch(`${sbUrl.replace(/\/+$/, "")}/rest/v1/member_profiles?on_conflict=slug`, {
        method: "POST",
        headers: {
          apikey: sbKey,
          Authorization: `Bearer ${sbKey}`,
          "Content-Type": "application/json",
          Prefer: "resolution=merge-duplicates",
        },
        body: JSON.stringify({
          slug: entry.slug,
          discord: entry.discord ?? null,
          steam: entry.steam ?? null,
          quote: entry.quote ?? null,
          updated_at: entry.updatedAt,
        }),
      });
    } catch {
      // Fall through to KV / disk.
    }
  }

  const kv = getKvConfig();
  if (kv) {
    try {
      await fetch(`${kv.url}/set/${encodeURIComponent(KV_KEY)}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${kv.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(JSON.stringify(next)),
      });
      return;
    } catch {
      // Fall through to disk fallback.
    }
  }

  try {
    const fs = await import("node:fs/promises");
    const path = await import("node:path");
    const dirPath = path.resolve(process.cwd(), "data");
    const filePath = path.join(dirPath, "member-profiles.json");
    await fs.mkdir(dirPath, { recursive: true });
    await fs.writeFile(filePath, JSON.stringify(next, null, 2), "utf-8");
  } catch {
    // Non-fatal on read-only serverless runtimes; in-memory store still holds updates for the instance.
  }
}

export const getAllGlobalMemberProfiles = createServerFn({ method: "GET" }).handler(
  async (): Promise<GlobalMemberProfilesMap> => {
    return readStore();
  },
);

export const saveGlobalMemberProfile = createServerFn({ method: "POST" })
  .inputValidator(
    (data: {
      slug: string;
      discord?: MemberDiscordLink | undefined;
      steam?: SteamProfileSummary | undefined;
      quote?: string | undefined;
    }) => data,
  )
  .handler(async ({ data }): Promise<GlobalMemberProfileData> => {
    const store = await readStore();
    const existing = store[data.slug] ?? {
      slug: data.slug,
      updatedAt: new Date().toISOString(),
    };

    const updated: GlobalMemberProfileData = {
      ...existing,
      slug: data.slug,
      ...(data.discord !== undefined ? { discord: data.discord } : {}),
      ...(data.steam !== undefined ? { steam: data.steam } : {}),
      ...(data.quote !== undefined ? { quote: data.quote } : {}),
      updatedAt: new Date().toISOString(),
    };

    store[data.slug] = updated;
    await writeStore(store, data.slug);
    return updated;
  });

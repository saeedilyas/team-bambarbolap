import { createServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";

import {
  DISCORD,
  members as defaultMembers,
  TEAM_NAME,
  TEAM_WORD,
  toMemberSlug,
  type Member,
} from "@/lib/team-data";

export type SiteConfig = {
  teamName: string;
  teamWord: string;
  discordName: string;
  discordUrl: string;
  renamedMembers: Record<string, string>; // slug -> new display name
  addedMembers: Array<{ name: string; slug: string }>;
};

const defaultConfig: SiteConfig = {
  teamName: TEAM_NAME,
  teamWord: TEAM_WORD,
  discordName: DISCORD.name,
  discordUrl: DISCORD.url,
  renamedMembers: {},
  addedMembers: [],
};

const CONFIG_EVENT = "bambarbola:site-config-updated";
let memoryConfig: SiteConfig = structuredClone(defaultConfig);

async function readSiteConfig(): Promise<SiteConfig> {
  const sbUrl =
    typeof process !== "undefined"
      ? process.env["SUPABASE_URL"] || process.env["VITE_SUPABASE_URL"]
      : undefined;
  const sbKey =
    typeof process !== "undefined"
      ? process.env["SUPABASE_PUBLISHABLE_KEY"] || process.env["VITE_SUPABASE_PUBLISHABLE_KEY"]
      : undefined;

  if (sbUrl && sbKey) {
    try {
      const res = await fetch(
        `${sbUrl.replace(/\/+$/, "")}/rest/v1/site_highlights?id=eq.config&select=state`,
        { headers: { apikey: sbKey, Authorization: `Bearer ${sbKey}` } },
      );
      if (res.ok) {
        const rows = (await res.json()) as Array<{ state?: Partial<SiteConfig> }>;
        if (rows[0]?.state) {
          memoryConfig = { ...defaultConfig, ...rows[0].state };
          return memoryConfig;
        }
      }
    } catch {
      // Fall through to disk/memory.
    }
  }

  try {
    const fs = await import("node:fs/promises");
    const path = await import("node:path");
    const raw = await fs.readFile(path.resolve(process.cwd(), "data", "site-config.json"), "utf-8");
    memoryConfig = { ...defaultConfig, ...(JSON.parse(raw) as Partial<SiteConfig>) };
    return memoryConfig;
  } catch {
    return memoryConfig;
  }
}

async function writeSiteConfig(next: SiteConfig): Promise<void> {
  memoryConfig = next;

  const sbUrl =
    typeof process !== "undefined"
      ? process.env["SUPABASE_URL"] || process.env["VITE_SUPABASE_URL"]
      : undefined;
  const sbKey =
    typeof process !== "undefined"
      ? process.env["SUPABASE_PUBLISHABLE_KEY"] || process.env["VITE_SUPABASE_PUBLISHABLE_KEY"]
      : undefined;

  if (sbUrl && sbKey) {
    try {
      await fetch(`${sbUrl.replace(/\/+$/, "")}/rest/v1/site_highlights?on_conflict=id`, {
        method: "POST",
        headers: {
          apikey: sbKey,
          Authorization: `Bearer ${sbKey}`,
          "Content-Type": "application/json",
          Prefer: "resolution=merge-duplicates",
        },
        body: JSON.stringify({
          id: "config",
          state: next,
          updated_at: new Date().toISOString(),
        }),
      });
    } catch {
      // Fall through to disk.
    }
  }

  try {
    const fs = await import("node:fs/promises");
    const path = await import("node:path");
    const dirPath = path.resolve(process.cwd(), "data");
    await fs.mkdir(dirPath, { recursive: true });
    await fs.writeFile(path.join(dirPath, "site-config.json"), JSON.stringify(next, null, 2), "utf-8");
  } catch {
    // Ignore on read-only runtimes.
  }
}

export const getSiteConfig = createServerFn({ method: "GET" }).handler(
  async (): Promise<SiteConfig> => readSiteConfig(),
);

export const saveSiteConfig = createServerFn({ method: "POST" })
  .inputValidator((data: Partial<SiteConfig>) => data)
  .handler(async ({ data }): Promise<SiteConfig> => {
    const current = await readSiteConfig();
    const next: SiteConfig = {
      ...current,
      ...data,
      renamedMembers: data.renamedMembers ?? current.renamedMembers,
      addedMembers: data.addedMembers ?? current.addedMembers,
    };
    await writeSiteConfig(next);
    return next;
  });

export function resolveCrewMembers(config: SiteConfig): Member[] {
  const base = defaultMembers.map((m) => ({
    ...m,
    name: config.renamedMembers[m.slug] ?? m.name,
  }));
  const extra: Member[] = config.addedMembers.map((a) => ({
    name: config.renamedMembers[a.slug] ?? a.name,
    slug: a.slug || toMemberSlug(a.name),
    status: "offline",
    recentGames: [],
  }));
  return [...base, ...extra];
}

export function notifySiteConfigUpdated() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(CONFIG_EVENT));
  }
}

export function useSiteConfig() {
  const [config, setConfig] = useState<SiteConfig>(defaultConfig);

  useEffect(() => {
    const load = () => {
      void getSiteConfig().then(setConfig);
    };
    load();
    window.addEventListener(CONFIG_EVENT, load);
    return () => window.removeEventListener(CONFIG_EVENT, load);
  }, []);

  return {
    config,
    crewMembers: resolveCrewMembers(config),
  };
}

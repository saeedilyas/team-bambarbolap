import { createServerFn } from "@tanstack/react-start";

export type AnnouncementItem = {
  id: string;
  title: string;
  body: string;
  tag: string;
  createdAt: string;
};

export type ReactionKey = "fire" | "aim" | "skull" | "crown";

export type ClipItem = {
  id: string;
  title: string;
  player: string;
  game: string;
  sourceType: "youtube" | "streamable" | "video";
  url: string;
  reactions: Record<ReactionKey, number>;
  createdAt: string;
};

export type HighlightsState = {
  announcementBar: {
    enabled: boolean;
    text: string;
  };
  announcements: AnnouncementItem[];
  clips: ClipItem[];
};

const KV_KEY = "bambarbola:highlights:v1";

const defaultState: HighlightsState = {
  announcementBar: {
    enabled: true,
    text: "Welcome to Team Bambarbola — Premier nights & Rob Run grinds live in Pixel Palace!",
  },
  announcements: [],
  clips: [],
};

let memoryState: HighlightsState = structuredClone(defaultState);

function getKvConfig(): { url: string; token: string } | null {
  if (typeof process === "undefined") return null;
  const url = process.env["KV_REST_API_URL"] || process.env["UPSTASH_REDIS_REST_URL"];
  const token = process.env["KV_REST_API_TOKEN"] || process.env["UPSTASH_REDIS_REST_TOKEN"];
  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ""), token };
}

async function readHighlights(): Promise<HighlightsState> {
  const sbUrl = typeof process !== "undefined" ? (process.env["SUPABASE_URL"] || process.env["VITE_SUPABASE_URL"]) : undefined;
  const sbKey = typeof process !== "undefined" ? (process.env["SUPABASE_PUBLISHABLE_KEY"] || process.env["VITE_SUPABASE_PUBLISHABLE_KEY"]) : undefined;
  if (sbUrl && sbKey) {
    try {
      const res = await fetch(
        `${sbUrl.replace(/\/+$/, "")}/rest/v1/site_highlights?id=eq.main&select=state`,
        { headers: { apikey: sbKey, Authorization: `Bearer ${sbKey}` } },
      );
      if (res.ok) {
        const rows = (await res.json()) as Array<{ state?: HighlightsState }>;
        if (rows[0]?.state) {
          memoryState = rows[0].state;
          return memoryState;
        }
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
        const json = (await res.json()) as { result?: string | HighlightsState | null };
        if (typeof json.result === "string") {
          memoryState = JSON.parse(json.result) as HighlightsState;
          return memoryState;
        }
        if (json.result && typeof json.result === "object") {
          memoryState = json.result;
          return memoryState;
        }
      }
    } catch {
      // Fall through to disk/memory.
    }
  }

  try {
    const fs = await import("node:fs/promises");
    const path = await import("node:path");
    const filePath = path.resolve(process.cwd(), "data", "highlights.json");
    const raw = await fs.readFile(filePath, "utf-8");
    memoryState = JSON.parse(raw) as HighlightsState;
    return memoryState;
  } catch {
    return memoryState;
  }
}

async function writeHighlights(next: HighlightsState): Promise<void> {
  memoryState = next;

  const sbUrl = typeof process !== "undefined" ? (process.env["SUPABASE_URL"] || process.env["VITE_SUPABASE_URL"]) : undefined;
  const sbKey = typeof process !== "undefined" ? (process.env["SUPABASE_PUBLISHABLE_KEY"] || process.env["VITE_SUPABASE_PUBLISHABLE_KEY"]) : undefined;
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
          id: "main",
          state: next,
          updated_at: new Date().toISOString(),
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
      // Fall through to disk.
    }
  }

  try {
    const fs = await import("node:fs/promises");
    const path = await import("node:path");
    const dirPath = path.resolve(process.cwd(), "data");
    await fs.mkdir(dirPath, { recursive: true });
    await fs.writeFile(path.join(dirPath, "highlights.json"), JSON.stringify(next, null, 2), "utf-8");
  } catch {
    // Ignore on read-only runtimes.
  }
}

export const getHighlightsState = createServerFn({ method: "GET" }).handler(
  async (): Promise<HighlightsState> => readHighlights(),
);

export const updateAnnouncementBar = createServerFn({ method: "POST" })
  .inputValidator((data: { enabled: boolean; text: string }) => data)
  .handler(async ({ data }): Promise<HighlightsState> => {
    const current = await readHighlights();
    const next: HighlightsState = {
      ...current,
      announcementBar: {
        enabled: data.enabled,
        text: data.text.trim(),
      },
    };
    await writeHighlights(next);
    return next;
  });

export const addAnnouncement = createServerFn({ method: "POST" })
  .inputValidator((data: { title: string; body: string; tag: string }) => data)
  .handler(async ({ data }): Promise<HighlightsState> => {
    const current = await readHighlights();
    const item: AnnouncementItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: data.title.trim(),
      body: data.body.trim(),
      tag: data.tag.trim() || "Update",
      createdAt: new Date().toISOString(),
    };
    const next: HighlightsState = {
      ...current,
      announcements: [item, ...current.announcements],
    };
    await writeHighlights(next);
    return next;
  });

export const deleteAnnouncement = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }): Promise<HighlightsState> => {
    const current = await readHighlights();
    const next: HighlightsState = {
      ...current,
      announcements: current.announcements.filter((a) => a.id !== data.id),
    };
    await writeHighlights(next);
    return next;
  });

export const addClip = createServerFn({ method: "POST" })
  .inputValidator(
    (data: {
      title: string;
      player: string;
      game: string;
      sourceType: "youtube" | "streamable" | "video";
      url: string;
    }) => data,
  )
  .handler(async ({ data }): Promise<HighlightsState> => {
    const current = await readHighlights();
    const clip: ClipItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: data.title.trim(),
      player: data.player.trim(),
      game: data.game.trim(),
      sourceType: data.sourceType,
      url: data.url.trim(),
      reactions: { fire: 0, aim: 0, skull: 0, crown: 0 },
      createdAt: new Date().toISOString(),
    };
    const next: HighlightsState = {
      ...current,
      clips: [clip, ...current.clips],
    };
    await writeHighlights(next);
    return next;
  });

export const reactToClip = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string; reaction: ReactionKey }) => data)
  .handler(async ({ data }): Promise<HighlightsState> => {
    const current = await readHighlights();
    const next: HighlightsState = {
      ...current,
      clips: current.clips.map((c) =>
        c.id === data.id
          ? {
              ...c,
              reactions: {
                ...c.reactions,
                [data.reaction]: (c.reactions[data.reaction] ?? 0) + 1,
              },
            }
          : c,
      ),
    };
    await writeHighlights(next);
    return next;
  });

export const deleteClip = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }): Promise<HighlightsState> => {
    const current = await readHighlights();
    const next: HighlightsState = {
      ...current,
      clips: current.clips.filter((c) => c.id !== data.id),
    };
    await writeHighlights(next);
    return next;
  });

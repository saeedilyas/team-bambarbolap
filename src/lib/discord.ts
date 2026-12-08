import { createServerFn } from "@tanstack/react-start";

export type DiscordPresenceStatus = "online" | "idle" | "dnd" | "offline";

export type DiscordUserSummary = {
  id: string;
  username: string;
  globalName: string;
  avatarUrl: string;
  bannerColor?: string | undefined;
  discordStatus?: DiscordPresenceStatus | undefined;
  discordActivity?: string | undefined;
  lanyardActive?: boolean | undefined;
};

type LanyardActivity = {
  type?: number;
  name?: string;
  details?: string;
  state?: string;
};

type LanyardResponse = {
  success?: boolean;
  data?: {
    discord_status?: DiscordPresenceStatus;
    discord_user?: {
      id?: string;
      username?: string;
      global_name?: string | null;
      avatar?: string | null;
    };
    activities?: LanyardActivity[];
  };
};

function buildAvatarUrl(id: string, avatarHash?: string | null, defaultUrl?: string): string {
  if (avatarHash) {
    const ext = avatarHash.startsWith("a_") ? "gif" : "png";
    return `https://cdn.discordapp.com/avatars/${id}/${avatarHash}.${ext}?size=256`;
  }
  if (defaultUrl) return defaultUrl;
  const idx = Number((BigInt(id) >> 22n) % 6n);
  return `https://cdn.discordapp.com/embed/avatars/${idx}.png`;
}

function formatLanyardActivity(activities?: LanyardActivity[]): string | undefined {
  if (!activities || activities.length === 0) return undefined;
  // Prefer game/playing (type 0), then streaming (1), listening (2), watching (3), custom (4).
  const game = activities.find((a) => a.type === 0 && a.name);
  if (game) {
    const extra = game.details || game.state;
    return extra ? `Playing ${game.name} — ${extra}` : `Playing ${game.name}`;
  }
  const listening = activities.find((a) => a.type === 2 && a.name);
  if (listening) {
    return listening.details ? `Listening: ${listening.details}` : `Listening to ${listening.name}`;
  }
  const custom = activities.find((a) => a.type === 4 && (a.state || a.name));
  if (custom) {
    return custom.state || custom.name;
  }
  const first = activities[0];
  return first?.name ? `${first.name}${first.details ? ` — ${first.details}` : ""}` : undefined;
}

async function fetchLanyardPresence(cleanId: string): Promise<LanyardResponse["data"] | undefined> {
  try {
    const res = await fetch(`https://api.lanyard.rest/v1/users/${cleanId}`, {
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return undefined;
    const json = (await res.json()) as LanyardResponse;
    return json.success ? json.data : undefined;
  } catch {
    return undefined;
  }
}

export const fetchDiscordUserById = createServerFn({ method: "POST" })
  .inputValidator((data: { userId: string }) => data)
  .handler(
    async ({
      data,
    }): Promise<{ ok: true; user: DiscordUserSummary } | { ok: false; error: string }> => {
      const cleanId = data.userId.trim();
      if (!/^\d{17,20}$/.test(cleanId)) {
        return {
          ok: false,
          error: "Enter a valid Discord User ID (17–20 digits, e.g. 80351110224678912).",
        };
      }

      const lanyardPromise = fetchLanyardPresence(cleanId);
      const botToken = typeof process !== "undefined" ? process.env["DISCORD_BOT_TOKEN"] : undefined;

      // Prefer official Discord API if DISCORD_BOT_TOKEN is configured.
      if (botToken) {
        try {
          const [res, lanyard] = await Promise.all([
            fetch(`https://discord.com/api/v10/users/${cleanId}`, {
              headers: { Authorization: `Bot ${botToken}` },
            }),
            lanyardPromise,
          ]);
          if (res.ok) {
            const raw = (await res.json()) as {
              id: string;
              username: string;
              global_name?: string | null;
              avatar?: string | null;
              banner_color?: string | null;
            };
            const activity = formatLanyardActivity(lanyard?.activities);
            return {
              ok: true,
              user: {
                id: raw.id,
                username: raw.username,
                globalName: raw.global_name || raw.username,
                avatarUrl: buildAvatarUrl(raw.id, raw.avatar),
                ...(raw.banner_color ? { bannerColor: raw.banner_color } : {}),
                ...(lanyard ? { lanyardActive: true, discordStatus: lanyard.discord_status } : {}),
                ...(activity ? { discordActivity: activity } : {}),
              },
            };
          }
        } catch {
          // Fall through to public lookup.
        }
      }

      try {
        const [res, lanyard] = await Promise.all([
          fetch(`https://japi.rest/discord/v1/user/${cleanId}`, {
            headers: { Accept: "application/json" },
          }),
          lanyardPromise,
        ]);

        const activity = formatLanyardActivity(lanyard?.activities);

        if (res.ok) {
          const json = (await res.json()) as {
            data?: {
              id?: string;
              username?: string;
              global_name?: string | null;
              avatar?: string | null;
              banner_color?: string | null;
              defaultAvatarURL?: string;
            };
          };
          const u = json.data;
          if (u?.id && u.username) {
            return {
              ok: true,
              user: {
                id: u.id,
                username: u.username,
                globalName: u.global_name || u.username,
                avatarUrl: buildAvatarUrl(u.id, u.avatar, u.defaultAvatarURL),
                ...(u.banner_color ? { bannerColor: u.banner_color } : {}),
                ...(lanyard ? { lanyardActive: true, discordStatus: lanyard.discord_status } : {}),
                ...(activity ? { discordActivity: activity } : {}),
              },
            };
          }
        }

        // Fallback if Lanyard succeeded even if japi.rest failed
        if (lanyard?.discord_user?.id && lanyard.discord_user.username) {
          const du = lanyard.discord_user;
          return {
            ok: true,
            user: {
              id: du.id!,
              username: du.username!,
              globalName: du.global_name || du.username!,
              avatarUrl: buildAvatarUrl(du.id!, du.avatar),
              lanyardActive: true,
              discordStatus: lanyard.discord_status,
              ...(activity ? { discordActivity: activity } : {}),
            },
          };
        }

        return { ok: false, error: "Discord user not found for that User ID." };
      } catch {
        return { ok: false, error: "Could not reach Discord lookup right now. Please try again." };
      }
    },
  );

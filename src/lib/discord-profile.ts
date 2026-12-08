import { useCallback, useEffect, useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import { fetchDiscordUserById, type DiscordPresenceStatus, type DiscordUserSummary } from "@/lib/discord";
import {
  getAllGlobalMemberProfiles,
  saveGlobalMemberProfile,
} from "@/lib/member-store";
import { fetchSteamActivity, type SteamProfileSummary } from "@/lib/steam";
import { getMemberBySlug, type RecentGameSession } from "@/lib/team-data";

export const STEAM_REFRESH_INTERVAL_MS = 10 * 60 * 1000;

export type MemberDiscordLink = {
  username: string;
  displayName: string;
  discordId?: string | undefined;
  avatarUrl?: string | undefined;
  discordStatus?: DiscordPresenceStatus | undefined;
  discordActivity?: string | undefined;
  lanyardActive?: boolean | undefined;
  syncedAt: string;
};

export type DiscordProfile = {
  connected: boolean;
  authMethod: "oauth" | "manual" | "userid";
  username: string;
  displayName: string;
  avatarUrl?: string | undefined;
  discordId?: string | undefined;
  discordStatus?: DiscordPresenceStatus | undefined;
  discordActivity?: string | undefined;
  lanyardActive?: boolean | undefined;
  linkedMemberSlug?: string | undefined;
  lfgStatus: string;
  steamUrl: string;
  steamSummary?: SteamProfileSummary | undefined;
  recentGames: RecentGameSession[];
  connectedAt?: string | undefined;
};

const STORAGE_KEY = "bambarbola.discord.profile.v1";
const MEMBER_STEAM_KEY = "bambarbola.member.steam.v1";
const MEMBER_DISCORD_KEY = "bambarbola.member.discord.v1";
const MEMBER_QUOTE_KEY = "bambarbola.member.quotes.v1";
export const PROFILE_EVENT_NAME = "bambarbola:discord-profile-updated";

const emptyProfile: DiscordProfile = {
  connected: false,
  authMethod: "manual",
  username: "",
  displayName: "",
  lfgStatus: "Online",
  steamUrl: "",
  recentGames: [],
};

function dispatchProfileEvent(detail?: DiscordProfile) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(PROFILE_EVENT_NAME, { detail: detail ?? readStoredProfile() }));
}

function readStoredProfile(): DiscordProfile {
  if (typeof window === "undefined") return emptyProfile;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyProfile;
    const parsed = JSON.parse(raw) as Partial<DiscordProfile>;
    return {
      ...emptyProfile,
      ...parsed,
      recentGames: Array.isArray(parsed.recentGames) ? parsed.recentGames : [],
    };
  } catch {
    return emptyProfile;
  }
}

function writeStoredProfile(profile: DiscordProfile) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    dispatchProfileEvent(profile);
  } catch {
    // Ignore storage quota errors in restricted browsing modes.
  }
}

export function getMemberSteamCache(slug: string): SteamProfileSummary | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const raw = window.localStorage.getItem(MEMBER_STEAM_KEY);
    if (!raw) return undefined;
    const map = JSON.parse(raw) as Record<string, SteamProfileSummary>;
    const entry = map[slug];
    if (!entry) return undefined;
    return {
      ...entry,
      stateMessage: entry.stateMessage.replace(/<br\s*\/?>/gi, " · ").replace(/<[^>]+>/g, ""),
    };
  } catch {
    return undefined;
  }
}

export function saveMemberSteamCache(slug: string, summary: SteamProfileSummary) {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(MEMBER_STEAM_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, SteamProfileSummary>) : {};
    map[slug] = summary;
    window.localStorage.setItem(MEMBER_STEAM_KEY, JSON.stringify(map));
    dispatchProfileEvent();
  } catch {
    // Ignore storage errors.
  }
  void saveGlobalMemberProfile({ data: { slug, steam: summary } }).catch(() => {});
}

export function getMemberDiscordCache(slug: string): MemberDiscordLink | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const raw = window.localStorage.getItem(MEMBER_DISCORD_KEY);
    if (!raw) return undefined;
    const map = JSON.parse(raw) as Record<string, MemberDiscordLink>;
    return map[slug];
  } catch {
    return undefined;
  }
}

export function saveMemberDiscordCache(slug: string, link: MemberDiscordLink) {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(MEMBER_DISCORD_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, MemberDiscordLink>) : {};
    map[slug] = link;
    window.localStorage.setItem(MEMBER_DISCORD_KEY, JSON.stringify(map));
    dispatchProfileEvent();
  } catch {
    // Ignore storage errors.
  }
  void saveGlobalMemberProfile({ data: { slug, discord: link } }).catch(() => {});
}

export function getMemberQuote(slug: string): string {
  if (typeof window === "undefined") return "";
  try {
    const raw = window.localStorage.getItem(MEMBER_QUOTE_KEY);
    if (!raw) return "";
    const map = JSON.parse(raw) as Record<string, string>;
    return map[slug] ?? "";
  } catch {
    return "";
  }
}

export function saveMemberQuote(slug: string, quote: string) {
  const trimmed = quote.trim();
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(MEMBER_QUOTE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    if (trimmed) {
      map[slug] = trimmed;
    } else {
      delete map[slug];
    }
    window.localStorage.setItem(MEMBER_QUOTE_KEY, JSON.stringify(map));
    dispatchProfileEvent();
  } catch {
    // Ignore storage errors.
  }
  void saveGlobalMemberProfile({ data: { slug, quote: trimmed } }).catch(() => {});
}

export function useGlobalMemberProfilesSync() {
  useEffect(() => {
    let active = true;
    void getAllGlobalMemberProfiles()
      .then((globalMap) => {
        if (!active || typeof window === "undefined") return;
        const steamMap = JSON.parse(
          window.localStorage.getItem(MEMBER_STEAM_KEY) || "{}",
        ) as Record<string, SteamProfileSummary>;
        const discordMap = JSON.parse(
          window.localStorage.getItem(MEMBER_DISCORD_KEY) || "{}",
        ) as Record<string, MemberDiscordLink>;
        const quoteMap = JSON.parse(
          window.localStorage.getItem(MEMBER_QUOTE_KEY) || "{}",
        ) as Record<string, string>;

        for (const [slug, entry] of Object.entries(globalMap)) {
          if (entry.steam) steamMap[slug] = entry.steam;
          if (entry.discord) discordMap[slug] = entry.discord;
          if (typeof entry.quote === "string") {
            if (entry.quote) quoteMap[slug] = entry.quote;
            else delete quoteMap[slug];
          }
        }

        window.localStorage.setItem(MEMBER_STEAM_KEY, JSON.stringify(steamMap));
        window.localStorage.setItem(MEMBER_DISCORD_KEY, JSON.stringify(discordMap));
        window.localStorage.setItem(MEMBER_QUOTE_KEY, JSON.stringify(quoteMap));
        dispatchProfileEvent();
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
}

export function isSteamStale(syncedAt?: string): boolean {
  if (!syncedAt) return true;
  const ts = Date.parse(syncedAt);
  if (Number.isNaN(ts)) return true;
  return Date.now() - ts >= STEAM_REFRESH_INTERVAL_MS;
}

export function clearStoredDiscordProfile() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    dispatchProfileEvent(emptyProfile);
  } catch {
    // Ignore storage errors.
  }
}

async function isDiscordOAuthEnabled(): Promise<boolean> {
  const url = import.meta.env["VITE_SUPABASE_URL"];
  const key = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) return false;
  try {
    const res = await fetch(`${String(url).replace(/\/+$/, "")}/auth/v1/settings`, {
      headers: { apikey: String(key) },
    });
    if (!res.ok) return false;
    const json = (await res.json()) as { external?: Record<string, boolean> };
    return Boolean(json.external?.["discord"]);
  } catch {
    return false;
  }
}

export function useDiscordProfile() {
  const [profile, setProfile] = useState<DiscordProfile>(emptyProfile);
  const [hydrating, setHydrating] = useState(true);

  const syncFromSupabaseAndStorage = useCallback(async () => {
    const stored = readStoredProfile();
    try {
      const { data } = await supabase.auth.getUser();
      const user = data.user;
      const discordIdentity = user?.identities?.find((id) => id.provider === "discord");

      if (user && (discordIdentity || user.app_metadata?.provider === "discord")) {
        const identityData = (discordIdentity?.identity_data ?? user.user_metadata ?? {}) as Record<
          string,
          unknown
        >;
        const customClaims = (identityData["custom_claims"] ?? {}) as Record<string, unknown>;
        const username =
          (typeof identityData["full_name"] === "string" && identityData["full_name"]) ||
          (typeof identityData["name"] === "string" && identityData["name"]) ||
          (typeof user.user_metadata?.["discord_username"] === "string" &&
            user.user_metadata["discord_username"]) ||
          stored.username ||
          "DiscordPlayer";
        const displayName =
          (typeof customClaims["global_name"] === "string" && customClaims["global_name"]) ||
          (typeof identityData["global_name"] === "string" && identityData["global_name"]) ||
          username;
        const avatarUrl =
          typeof identityData["avatar_url"] === "string"
            ? identityData["avatar_url"]
            : stored.avatarUrl;
        const discordId =
          typeof identityData["provider_id"] === "string"
            ? identityData["provider_id"]
            : discordIdentity?.id;

        const merged: DiscordProfile = {
          ...stored,
          connected: true,
          authMethod: "oauth",
          username: username.replace(/^@/, ""),
          displayName,
          avatarUrl,
          discordId,
          connectedAt: stored.connectedAt ?? new Date().toISOString(),
        };
        writeStoredProfile(merged);
        setProfile(merged);
        setHydrating(false);
        return;
      }
    } catch {
      // Fall back to locally linked Discord profile.
    }

    setProfile(stored);
    setHydrating(false);
  }, []);

  const syncSteamProfile = useCallback(
    async (steamInput: string, targetMemberSlug?: string) => {
      const result = await fetchSteamActivity({ data: { steamInput } });
      if (!result.ok) {
        return { ok: false as const, error: result.error };
      }

      const summary = result.profile;
      const slugToSave = targetMemberSlug ?? readStoredProfile().linkedMemberSlug;
      if (slugToSave) {
        saveMemberSteamCache(slugToSave, summary);
      }

      if (!targetMemberSlug || targetMemberSlug === readStoredProfile().linkedMemberSlug) {
        const current = readStoredProfile();
        const next: DiscordProfile = {
          ...current,
          steamUrl: summary.profileUrl,
          steamSummary: summary,
          recentGames: summary.recentGames,
          avatarUrl: current.avatarUrl || summary.avatarUrl,
        };
        writeStoredProfile(next);
        setProfile(next);
      }

      return { ok: true as const, profile: summary };
    },
    [],
  );

  useEffect(() => {
    void syncFromSupabaseAndStorage();

    const onUpdate = (e: Event) => {
      const custom = e as CustomEvent<DiscordProfile>;
      setProfile(custom.detail ?? readStoredProfile());
    };
    window.addEventListener(PROFILE_EVENT_NAME, onUpdate);

    const { data } = supabase.auth.onAuthStateChange(() => {
      void syncFromSupabaseAndStorage();
    });

    return () => {
      window.removeEventListener(PROFILE_EVENT_NAME, onUpdate);
      data.subscription.unsubscribe();
    };
  }, [syncFromSupabaseAndStorage]);

  // Auto-refresh synced Steam profile every 10 minutes.
  useEffect(() => {
    if (!profile.steamUrl) return;
    if (isSteamStale(profile.steamSummary?.syncedAt)) {
      void syncSteamProfile(profile.steamUrl);
    }
    const timer = window.setInterval(() => {
      const current = readStoredProfile();
      if (current.steamUrl) {
        void syncSteamProfile(current.steamUrl);
      }
    }, STEAM_REFRESH_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [profile.steamUrl, profile.steamSummary?.syncedAt, syncSteamProfile]);

  const linkManualDiscord = useCallback(
    async (input: {
      username: string;
      displayName?: string | undefined;
      discordId?: string | undefined;
      avatarUrl?: string | undefined;
      linkedMemberSlug?: string | undefined;
      lfgStatus?: string | undefined;
    }) => {
      const cleanHandle = input.username.trim().replace(/^@+/, "");
      const member = input.linkedMemberSlug ? getMemberBySlug(input.linkedMemberSlug) : undefined;
      const current = readStoredProfile();
      const next: DiscordProfile = {
        ...current,
        connected: true,
        authMethod: input.discordId ? "userid" : "manual",
        username: cleanHandle,
        displayName: input.displayName?.trim() || member?.name || cleanHandle,
        discordId: input.discordId ?? current.discordId,
        avatarUrl: input.avatarUrl ?? current.avatarUrl,
        linkedMemberSlug: member?.slug || undefined,
        lfgStatus: input.lfgStatus?.trim() || current.lfgStatus || "Online",
        connectedAt: new Date().toISOString(),
      };
      writeStoredProfile(next);
      setProfile(next);

      if (member) {
        saveMemberDiscordCache(member.slug, {
          username: cleanHandle,
          displayName: next.displayName,
          discordId: next.discordId,
          avatarUrl: next.avatarUrl,
          syncedAt: new Date().toISOString(),
        });
      }

      try {
        const { data } = await supabase.auth.getUser();
        if (data.user) {
          await supabase.auth.updateUser({
            data: {
              discord_username: cleanHandle,
              discord_display_name: next.displayName,
              discord_id: next.discordId ?? null,
              linked_member_slug: next.linkedMemberSlug ?? null,
            },
          });
        }
      } catch {
        // Non-blocking: local profile is already saved.
      }
      return next;
    },
    [],
  );

  const syncDiscordById = useCallback(
    async (
      userId: string,
      targetMemberSlug?: string,
    ): Promise<{ ok: true; user: DiscordUserSummary } | { ok: false; error: string }> => {
      const res = await fetchDiscordUserById({ data: { userId } });
      if (!res.ok) return res;

      const u = res.user;
      if (targetMemberSlug) {
        saveMemberDiscordCache(targetMemberSlug, {
          username: u.username,
          displayName: u.globalName,
          discordId: u.id,
          avatarUrl: u.avatarUrl,
          discordStatus: u.discordStatus,
          discordActivity: u.discordActivity,
          lanyardActive: u.lanyardActive,
          syncedAt: new Date().toISOString(),
        });
      }

      if (!targetMemberSlug || targetMemberSlug === readStoredProfile().linkedMemberSlug) {
        const current = readStoredProfile();
        const next: DiscordProfile = {
          ...current,
          connected: true,
          authMethod: "userid",
          username: u.username,
          displayName: u.globalName,
          discordId: u.id,
          avatarUrl: u.avatarUrl,
          discordStatus: u.discordStatus,
          discordActivity: u.discordActivity,
          lanyardActive: u.lanyardActive,
          connectedAt: current.connectedAt ?? new Date().toISOString(),
        };
        writeStoredProfile(next);
        setProfile(next);
      }

      return { ok: true, user: u };
    },
    [],
  );

  const updateProfile = useCallback((patch: Partial<DiscordProfile>) => {
    const next: DiscordProfile = { ...readStoredProfile(), ...patch };
    writeStoredProfile(next);
    setProfile(next);
    return next;
  }, []);

  const disconnect = useCallback(async () => {
    clearStoredDiscordProfile();
    setProfile(emptyProfile);
    try {
      const { data } = await supabase.auth.getUser();
      const discordIdentity = data.user?.identities?.find((id) => id.provider === "discord");
      if (discordIdentity && (data.user?.identities?.length ?? 0) > 1) {
        await supabase.auth.unlinkIdentity(discordIdentity);
      }
    } catch {
      // Ignore unlink errors if user only had local link.
    }
  }, []);

  const startDiscordOAuth = useCallback(async () => {
    const enabled = await isDiscordOAuthEnabled();
    if (!enabled) {
      return {
        error:
          "Discord OAuth is not enabled on the Supabase project yet. Use Discord User ID sync or Quick Handle Link below.",
      };
    }

    const redirectTo = `${window.location.origin}/profile`;
    const { data: sessionData } = await supabase.auth.getSession();

    if (sessionData.session) {
      const { error } = await supabase.auth.linkIdentity({
        provider: "discord",
        options: { redirectTo },
      });
      if (error) return { error: error.message };
      return { ok: true };
    }

    const { error } = await supabase.auth.signInWithOAuth({
      provider: "discord",
      options: { redirectTo },
    });
    if (error) return { error: error.message };
    return { ok: true };
  }, []);

  return {
    profile,
    hydrating,
    linkManualDiscord,
    syncDiscordById,
    syncSteamProfile,
    updateProfile,
    disconnect,
    startDiscordOAuth,
  };
}

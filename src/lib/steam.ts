import { createServerFn } from "@tanstack/react-start";

import type { RecentGameSession } from "@/lib/team-data";

export type SteamProfileSummary = {
  steamId64: string;
  personaName: string;
  avatarUrl: string;
  onlineState: "online" | "in-game" | "offline";
  stateMessage: string;
  privacyState: string;
  hoursPlayed2Wk: number;
  profileUrl: string;
  recentGames: RecentGameSession[];
  syncedAt: string;
};

function decodeXmlEntities(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<br\s*\/?>/gi, " · ")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function extractTag(xml: string, tag: string): string {
  const match = xml.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, "i"));
  return match?.[1] ? decodeXmlEntities(match[1]) : "";
}

function parseSteamTarget(rawInput: string): { path: string; canonicalUrl: string } | null {
  const input = rawInput.trim();
  if (!input) return null;

  // 17-digit SteamID64
  if (/^\d{17}$/.test(input)) {
    return {
      path: `profiles/${input}`,
      canonicalUrl: `https://steamcommunity.com/profiles/${input}`,
    };
  }

  // Full Steam Community URL
  const urlMatch = input.match(
    /steamcommunity\.com\/(id|profiles)\/([a-zA-Z0-9_-]+)/i,
  );
  if (urlMatch?.[1] && urlMatch[2]) {
    const kind = urlMatch[1].toLowerCase();
    const id = urlMatch[2];
    return {
      path: `${kind}/${id}`,
      canonicalUrl: `https://steamcommunity.com/${kind}/${id}`,
    };
  }

  // Plain vanity username (e.g. "robinwalker")
  if (/^[a-zA-Z0-9_-]{2,64}$/.test(input)) {
    return {
      path: `id/${input}`,
      canonicalUrl: `https://steamcommunity.com/id/${input}`,
    };
  }

  return null;
}

export function parseSteamXml(xml: string, canonicalUrl: string): SteamProfileSummary | { error: string } {
  const errorMsg = extractTag(xml, "error");
  if (errorMsg) {
    return { error: errorMsg };
  }

  const steamId64 = extractTag(xml, "steamID64");
  if (!steamId64) {
    return { error: "Could not find a Steam profile for that URL or ID." };
  }

  const personaName = extractTag(xml, "steamID") || "Steam Player";
  const avatarUrl = extractTag(xml, "avatarFull");
  const rawOnline = extractTag(xml, "onlineState").toLowerCase();
  const onlineState: SteamProfileSummary["onlineState"] =
    rawOnline === "in-game" ? "in-game" : rawOnline === "online" ? "online" : "offline";
  const stateMessage = extractTag(xml, "stateMessage") || "Offline";
  const privacyState = extractTag(xml, "privacyState") || "unknown";
  const hours2WkRaw = Number.parseFloat(extractTag(xml, "hoursPlayed2Wk") || "0");
  const hoursPlayed2Wk = Number.isFinite(hours2WkRaw) ? hours2WkRaw : 0;

  const recentGames: RecentGameSession[] = [];
  const gameBlocks = xml.match(/<mostPlayedGame>[\s\S]*?<\/mostPlayedGame>/gi) ?? [];

  for (const block of gameBlocks) {
    const game = extractTag(block, "gameName");
    if (!game) continue;
    const recentRaw = Number.parseFloat(extractTag(block, "hoursPlayed").replace(/,/g, "") || "0");
    const totalRaw = Number.parseFloat(extractTag(block, "hoursOnRecord").replace(/,/g, "") || "0");
    const gameIcon = extractTag(block, "gameIcon");

    recentGames.push({
      game,
      recentHours: Number.isFinite(recentRaw) ? Number(recentRaw.toFixed(1)) : 0,
      totalHours: Number.isFinite(totalRaw) ? Number(totalRaw.toFixed(1)) : 0,
      lastPlayed:
        onlineState === "in-game" && stateMessage.toLowerCase().includes(game.toLowerCase())
          ? "Playing now"
          : "Last 2 weeks (Steam)",
      ...(gameIcon ? { iconUrl: gameIcon } : {}),
    });
  }

  return {
    steamId64,
    personaName,
    avatarUrl,
    onlineState,
    stateMessage,
    privacyState,
    hoursPlayed2Wk,
    profileUrl: canonicalUrl,
    recentGames,
    syncedAt: new Date().toISOString(),
  };
}

export const fetchSteamActivity = createServerFn({ method: "POST" })
  .inputValidator((data: { steamInput: string }) => data)
  .handler(async ({ data }): Promise<{ ok: true; profile: SteamProfileSummary } | { ok: false; error: string }> => {
    const target = parseSteamTarget(data.steamInput);
    if (!target) {
      return {
        ok: false,
        error: "Enter a valid Steam URL (steamcommunity.com/id/...), Steam64 ID, or vanity name.",
      };
    }

    try {
      const res = await fetch(`https://steamcommunity.com/${target.path}/?xml=1`, {
        headers: {
          "User-Agent": "TeamBambarbola/1.0 (+https://steamcommunity.com)",
          Accept: "application/xml, text/xml",
        },
      });
      if (!res.ok) {
        return { ok: false, error: `Steam returned HTTP ${res.status}. Please try again.` };
      }
      const xml = await res.text();
      const parsed = parseSteamXml(xml, target.canonicalUrl);
      if ("error" in parsed) {
        return { ok: false, error: parsed.error };
      }
      return { ok: true, profile: parsed };
    } catch {
      return { ok: false, error: "Could not reach Steam right now. Please try again." };
    }
  });

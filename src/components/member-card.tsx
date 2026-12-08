import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Clock, Quote } from "lucide-react";
import { useEffect, useState } from "react";

import { DiscordIcon, SpotlightCard, StatusDot } from "@/components/motion";
import {
  getMemberDiscordCache,
  getMemberQuote,
  getMemberSteamCache,
  PROFILE_EVENT_NAME,
  type MemberDiscordLink,
} from "@/lib/discord-profile";
import type { SteamProfileSummary } from "@/lib/steam";
import { getTotalRecentHours, type Member } from "@/lib/team-data";

export function MemberCard({ member }: { member: Member }) {
  const [steamCache, setSteamCache] = useState<SteamProfileSummary | undefined>(undefined);
  const [discordCache, setDiscordCache] = useState<MemberDiscordLink | undefined>(undefined);
  const [quote, setQuote] = useState<string>(member.quote ?? "");

  useEffect(() => {
    const sync = () => {
      setSteamCache(getMemberSteamCache(member.slug));
      setDiscordCache(getMemberDiscordCache(member.slug));
      setQuote(getMemberQuote(member.slug) || member.quote || "");
    };
    sync();
    window.addEventListener(PROFILE_EVENT_NAME, sync);
    return () => window.removeEventListener(PROFILE_EVENT_NAME, sync);
  }, [member.slug, member.quote]);

  const effectiveStatus =
    steamCache?.onlineState === "in-game"
      ? "in-game"
      : discordCache?.discordStatus === "online" ||
          discordCache?.discordStatus === "idle" ||
          discordCache?.discordStatus === "dnd"
        ? "online"
        : steamCache?.onlineState ?? member.status;

  const effectiveActivity =
    discordCache?.discordActivity ||
    steamCache?.stateMessage ||
    (discordCache?.discordStatus && discordCache.discordStatus !== "offline"
      ? `Discord: ${discordCache.discordStatus}`
      : undefined) ||
    member.currentActivity ||
    "Crew member";

  const hasLiveStatus = Boolean(steamCache || discordCache?.lanyardActive);
  const effectiveGames = steamCache?.recentGames ?? member.recentGames;
  const recentHours =
    steamCache && steamCache.hoursPlayed2Wk > 0 && effectiveGames.length === 0
      ? steamCache.hoursPlayed2Wk
      : getTotalRecentHours({ recentGames: effectiveGames });
  const avatarUrl = discordCache?.avatarUrl ?? steamCache?.avatarUrl;
  const discordLabel = discordCache?.username
    ? `@${discordCache.username}`
    : member.discordHandle;

  return (
    <Link
      to="/members/$slug"
      params={{ slug: member.slug }}
      className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <SpotlightCard className="h-full p-5">
        <article className="flex h-full flex-col justify-between gap-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3.5">
              <div className="relative shrink-0">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt=""
                    className="size-12 rounded-full object-cover ring-1 ring-primary/40 transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div
                    aria-hidden="true"
                    className="flex size-12 items-center justify-center rounded-full bg-gradient-to-br from-primary/30 via-primary/15 to-accent font-display text-lg font-semibold text-primary-glow ring-1 ring-primary/40 transition-transform duration-300 group-hover:scale-105"
                  >
                    {member.name.charAt(0).toUpperCase()}
                  </div>
                )}
                {hasLiveStatus ? (
                  <StatusDot
                    status={effectiveStatus}
                    className="absolute -bottom-0.5 -right-0.5"
                  />
                ) : null}
              </div>
              <div className="min-w-0">
                <h3 className="truncate text-base font-semibold text-foreground transition-colors group-hover:text-primary-glow">
                  {member.name}
                </h3>
                {member.role ? (
                  <p className="truncate text-xs font-medium text-primary-glow/90">{member.role}</p>
                ) : null}
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {effectiveActivity}
                </p>
              </div>
            </div>
            <ArrowUpRight
              aria-hidden="true"
              className="size-4 shrink-0 text-muted-foreground/60 transition-all duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary-glow"
            />
          </div>

          {quote ? (
            <p className="line-clamp-2 flex items-start gap-1.5 rounded-lg border border-border/50 bg-background/40 px-3 py-2 text-xs italic text-muted-foreground">
              <Quote className="mt-0.5 size-3 shrink-0 text-primary-glow/80" aria-hidden="true" />
              <span>“{quote}”</span>
            </p>
          ) : null}

          <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-3 text-xs">
            <span className="inline-flex min-w-0 items-center gap-1 truncate rounded-md bg-secondary/70 px-2 py-0.5 font-medium text-secondary-foreground">
              {discordLabel ? (
                <>
                  <DiscordIcon className="size-3 shrink-0 text-[#7983F5]" />
                  <span className="truncate">{discordLabel}</span>
                </>
              ) : (
                member.mainGame ?? "View profile"
              )}
            </span>
            {steamCache || effectiveGames.length > 0 ? (
              <span className="inline-flex shrink-0 items-center gap-1 text-muted-foreground">
                <Clock className="size-3.5 text-primary-glow" aria-hidden="true" />
                <strong className="font-semibold text-foreground">{recentHours}h</strong>
                <span>/ 2w</span>
              </span>
            ) : (
              <span className="text-muted-foreground/80">Steam not linked</span>
            )}
          </div>
        </article>
      </SpotlightCard>
    </Link>
  );
}

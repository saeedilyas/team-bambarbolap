import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Gamepad2,
  Quote,
  RefreshCw,
  Save,
  Settings,
  Trophy,
} from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { CountUp, DiscordIcon, Reveal, SpotlightCard, StatusDot } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  getMemberDiscordCache,
  getMemberQuote,
  getMemberSteamCache,
  isSteamStale,
  saveMemberDiscordCache,
  saveMemberQuote,
  STEAM_REFRESH_INTERVAL_MS,
  useDiscordProfile,
  useGlobalMemberProfilesSync,
  type MemberDiscordLink,
} from "@/lib/discord-profile";
import { useOwnerSession } from "@/lib/owner-auth";
import type { SteamProfileSummary } from "@/lib/steam";
import {
  getMemberBySlug,
  getTotalAllTimeHours,
  getTotalRecentHours,
  members,
} from "@/lib/team-data";

export const Route = createFileRoute("/members_/$slug")({
  loader: ({ params }) => {
    const member = getMemberBySlug(params.slug);
    if (!member) throw notFound();
    return { member };
  },
  head: ({ loaderData }) => ({
    meta: [
      {
        title: loaderData
          ? `${loaderData.member.name} — Team Bambarbola`
          : "Member — Team Bambarbola",
      },
      {
        name: "description",
        content: loaderData
          ? `Profile and recently played game hours for ${loaderData.member.name} of Team Bambarbola.`
          : "Team Bambarbola member profile.",
      },
    ],
  }),
  component: MemberProfilePage,
});

function MemberProfilePage() {
  useGlobalMemberProfilesSync();
  const isOwner = useOwnerSession();
  const { member } = Route.useLoaderData();
  const { syncDiscordById, syncSteamProfile } = useDiscordProfile();
  const [copied, setCopied] = useState(false);

  const [steamCache, setSteamCache] = useState<SteamProfileSummary | undefined>(undefined);
  const [steamInput, setSteamInput] = useState(member.steamUrl ?? "");
  const [syncingSteam, setSyncingSteam] = useState(false);

  const [discordCache, setDiscordCache] = useState<MemberDiscordLink | undefined>(undefined);
  const [discordInput, setDiscordInput] = useState("");
  const [syncingDiscord, setSyncingDiscord] = useState(false);

  const [quoteText, setQuoteText] = useState("");
  const [savedQuote, setSavedQuote] = useState("");

  useEffect(() => {
    const sc = getMemberSteamCache(member.slug);
    const dc = getMemberDiscordCache(member.slug);
    const q = getMemberQuote(member.slug) || member.quote || "";
    setSteamCache(sc);
    setSteamInput(sc?.profileUrl ?? member.steamUrl ?? "");
    setDiscordCache(dc);
    setDiscordInput(dc?.discordId ?? dc?.username ?? member.discordHandle ?? "");
    setSavedQuote(q);
    setQuoteText(q);
  }, [member.slug, member.steamUrl, member.discordHandle, member.quote]);

  const refreshSteamNow = useCallback(
    async (targetUrl: string, silent = true) => {
      if (!targetUrl.trim()) return;
      if (!silent) setSyncingSteam(true);
      const res = await syncSteamProfile(targetUrl.trim(), member.slug);
      if (!silent) setSyncingSteam(false);
      if (res.ok) {
        setSteamCache(res.profile);
        if (!silent) toast.success(`Synced Steam (${res.profile.personaName})`);
      } else if (!silent) {
        toast.error(res.error);
      }
    },
    [member.slug, syncSteamProfile],
  );

  // Auto-refresh synced Steam profile every 10 minutes.
  useEffect(() => {
    const url = steamCache?.profileUrl ?? member.steamUrl;
    if (!url) return;
    if (isSteamStale(steamCache?.syncedAt)) {
      void refreshSteamNow(url);
    }
    const timer = window.setInterval(() => {
      void refreshSteamNow(url);
    }, STEAM_REFRESH_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [steamCache?.profileUrl, steamCache?.syncedAt, member.steamUrl, refreshSteamNow]);

  const effectiveGames = steamCache?.recentGames ?? member.recentGames;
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
    member.currentActivity ||
    "No live activity synced";
  const effectiveAvatar = discordCache?.avatarUrl ?? steamCache?.avatarUrl;
  const effectiveDiscord = discordCache?.username
    ? `@${discordCache.username}`
    : member.discordHandle;

  const recentTotal =
    steamCache && steamCache.hoursPlayed2Wk > 0 && effectiveGames.length === 0
      ? steamCache.hoursPlayed2Wk
      : getTotalRecentHours({ recentGames: effectiveGames });
  const allTimeTotal = getTotalAllTimeHours({ recentGames: effectiveGames });
  const maxRecent = Math.max(...effectiveGames.map((g) => g.recentHours), 1);

  const currentIdx = members.findIndex((m) => m.slug === member.slug);
  const prevMember = members[(currentIdx - 1 + members.length) % members.length] ?? member;
  const nextMember = members[(currentIdx + 1) % members.length] ?? member;

  function copyDiscord() {
    if (!effectiveDiscord) return;
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(effectiveDiscord);
      setCopied(true);
      toast.success(`Copied ${effectiveDiscord}`);
      setTimeout(() => setCopied(false), 1800);
    }
  }

  async function handleSteamSubmit(e: FormEvent) {
    e.preventDefault();
    if (!steamInput.trim()) {
      toast.error("Enter a Steam profile URL, Steam64 ID, or vanity name.");
      return;
    }
    await refreshSteamNow(steamInput, false);
  }

  async function handleDiscordSubmit(e: FormEvent) {
    e.preventDefault();
    const raw = discordInput.trim();
    if (!raw) {
      toast.error("Enter a Discord User ID (17–20 digits) or Discord username.");
      return;
    }
    if (/^\d{17,20}$/.test(raw)) {
      setSyncingDiscord(true);
      const res = await syncDiscordById(raw, member.slug);
      setSyncingDiscord(false);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setDiscordCache({
        username: res.user.username,
        displayName: res.user.globalName,
        discordId: res.user.id,
        avatarUrl: res.user.avatarUrl,
        discordStatus: res.user.discordStatus,
        discordActivity: res.user.discordActivity,
        lanyardActive: res.user.lanyardActive,
        syncedAt: new Date().toISOString(),
      });
      toast.success(`Synced Discord @${res.user.username}`);
      return;
    }
    const clean = raw.replace(/^@+/, "");
    const next: MemberDiscordLink = {
      username: clean,
      displayName: member.name,
      syncedAt: new Date().toISOString(),
    };
    saveMemberDiscordCache(member.slug, next);
    setDiscordCache(next);
    toast.success(`Linked Discord @${clean}`);
  }

  function handleSaveQuote(e: FormEvent) {
    e.preventDefault();
    const trimmed = quoteText.trim();
    saveMemberQuote(member.slug, trimmed);
    setSavedQuote(trimmed);
    toast.success(trimmed ? "Quote saved!" : "Quote cleared.");
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:py-16">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/members"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            All members
          </Link>
          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link to="/members/$slug" params={{ slug: prevMember.slug }}>
                <ArrowLeft className="size-3.5" aria-hidden="true" />
                {prevMember.name}
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to="/members/$slug" params={{ slug: nextMember.slug }}>
                {nextMember.name}
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>

        {/* Profile Hero Card */}
        <Reveal>
          <div className="relative overflow-hidden rounded-2xl border border-border bg-card/85 p-6 backdrop-blur-md sm:p-8">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-primary/15 blur-3xl"
            />
            <div className="relative flex flex-col justify-between gap-6 md:flex-row md:items-center">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                <div className="relative shrink-0 self-start">
                  {effectiveAvatar ? (
                    <img
                      src={effectiveAvatar}
                      alt={member.name}
                      className="size-20 rounded-2xl object-cover ring-1 ring-primary/50 shadow-glow"
                    />
                  ) : (
                    <div className="flex size-20 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/35 via-primary/15 to-accent font-display text-3xl font-bold text-primary-glow ring-1 ring-primary/50 shadow-glow">
                      {member.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <StatusDot status={effectiveStatus} className="absolute -bottom-1 -right-1" />
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                      {member.name}
                    </h1>
                    {member.role ? (
                      <span className="rounded-full border border-primary/40 bg-primary/15 px-3 py-0.5 text-xs font-medium text-primary-glow">
                        {member.role}
                      </span>
                    ) : null}
                    {steamCache ? (
                      <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
                        Steam Auto-Sync (10m)
                      </span>
                    ) : null}
                  </div>

                  {savedQuote ? (
                    <p className="mt-2 flex items-center gap-1.5 text-sm italic text-muted-foreground">
                      <Quote className="size-3.5 shrink-0 text-primary-glow" aria-hidden="true" />
                      “{savedQuote}”
                    </p>
                  ) : null}

                  <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    {effectiveDiscord ? (
                      <button
                        type="button"
                        onClick={copyDiscord}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#5865F2]/40 bg-[#5865F2]/15 px-2.5 py-1 font-medium text-foreground transition-colors hover:bg-[#5865F2]/25"
                      >
                        <DiscordIcon className="size-3.5 text-[#7983F5]" />
                        <span>{effectiveDiscord}</span>
                        {copied ? (
                          <Check className="size-3 text-emerald-400" aria-hidden="true" />
                        ) : (
                          <Copy className="size-3 opacity-70" aria-hidden="true" />
                        )}
                      </button>
                    ) : null}
                    {steamCache ? (
                      <a
                        href={steamCache.profileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/70 px-2.5 py-1 font-medium text-foreground hover:border-primary/50"
                      >
                        <span>Steam: {steamCache.personaName}</span>
                        <ExternalLink className="size-3" aria-hidden="true" />
                      </a>
                    ) : null}
                    <span className="inline-flex items-center gap-1.5 text-foreground/90">
                      <StatusDot status={effectiveStatus} />
                      {effectiveActivity}
                    </span>
                  </div>
                </div>
              </div>

              {isOwner ? (
                <div className="flex shrink-0 flex-wrap gap-2">
                  <Button asChild variant="outline" size="sm">
                    <Link to="/admin">
                      <Settings className="size-4" />
                      Edit in Owner Settings
                    </Link>
                  </Button>
                </div>
              ) : null}
            </div>
          </div>
        </Reveal>

        {/* Live Discord & Steam Activity Cards */}
        {(discordCache || steamCache) ? (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {discordCache ? (
              <Reveal delay={40}>
                <SpotlightCard className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <DiscordIcon className="size-4 text-[#7983F5]" />
                      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Discord Activity
                      </span>
                    </div>
                    {discordCache.discordStatus ? (
                      <span className="rounded-full border border-[#5865F2]/40 bg-[#5865F2]/15 px-2.5 py-0.5 text-[11px] font-medium capitalize text-foreground">
                        {discordCache.discordStatus}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-2.5 text-sm font-medium text-foreground">
                    {discordCache.discordActivity ||
                      (discordCache.lanyardActive
                        ? `Currently ${discordCache.discordStatus ?? "online"} on Discord`
                        : `Linked as @${discordCache.username}`)}
                  </p>
                </SpotlightCard>
              </Reveal>
            ) : null}

            {steamCache ? (
              <Reveal delay={80}>
                <SpotlightCard className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Gamepad2 className="size-4 text-primary-glow" aria-hidden="true" />
                      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Steam Activity
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/70 px-2.5 py-0.5 text-[11px] font-medium text-foreground">
                      <StatusDot status={steamCache.onlineState} />
                      {steamCache.onlineState}
                    </span>
                  </div>
                  <p className="mt-2.5 text-sm font-medium text-foreground">
                    {steamCache.stateMessage}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {steamCache.hoursPlayed2Wk} hrs played in the last 2 weeks
                  </p>
                </SpotlightCard>
              </Reveal>
            ) : null}
          </div>
        ) : null}

        {/* Key Stats */}
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <Reveal delay={60}>
            <SpotlightCard className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  Recent Hours (2 Weeks)
                </span>
                <Clock className="size-4 text-primary-glow" aria-hidden="true" />
              </div>
              <p className="mt-2 font-display text-2xl font-bold text-foreground">
                {steamCache || effectiveGames.length > 0 ? (
                  <CountUp value={recentTotal} decimals={1} suffix=" hrs" />
                ) : (
                  <span className="text-base font-medium text-muted-foreground">Not synced</span>
                )}
              </p>
            </SpotlightCard>
          </Reveal>
          <Reveal delay={120}>
            <SpotlightCard className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  All-Time Tracked Hours
                </span>
                <Trophy className="size-4 text-primary-glow" aria-hidden="true" />
              </div>
              <p className="mt-2 font-display text-2xl font-bold text-foreground">
                {effectiveGames.length > 0 ? (
                  <CountUp value={allTimeTotal} suffix=" hrs" />
                ) : (
                  <span className="text-base font-medium text-muted-foreground">Not synced</span>
                )}
              </p>
            </SpotlightCard>
          </Reveal>
          <Reveal delay={180}>
            <SpotlightCard className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  Recently Played Games
                </span>
                <Gamepad2 className="size-4 text-primary-glow" aria-hidden="true" />
              </div>
              <p className="mt-2 font-display text-2xl font-bold text-foreground">
                {effectiveGames.length > 0 ? (
                  <CountUp value={effectiveGames.length} />
                ) : (
                  <span className="text-base font-medium text-muted-foreground">—</span>
                )}
              </p>
            </SpotlightCard>
          </Reveal>
        </div>

        {/* Recently Played Games & Steam Sync */}
        <Reveal delay={160} className="mt-8">
          <section className="rounded-2xl border border-border bg-card/85 p-6 backdrop-blur-md sm:p-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl font-semibold">Recently Played Games</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {steamCache
                    ? `Live data from Steam (${steamCache.personaName}) • Refreshes every 10 mins`
                    : "Sync this player's public Steam profile to display actual game hours."}
                </p>
              </div>
              {steamCache ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/15 px-3 py-1 text-xs font-medium text-primary-glow">
                  <Clock className="size-3.5" aria-hidden="true" />
                  Synced {new Date(steamCache.syncedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </span>
              ) : null}
            </div>

            {effectiveGames.length > 0 ? (
              <div className="mt-6 space-y-4">
                {effectiveGames.map((session, idx) => {
                  const pct = Math.max(8, Math.round((session.recentHours / maxRecent) * 100));
                  return (
                    <div
                      key={session.game}
                      className="rounded-xl border border-border/80 bg-background/50 p-4 transition-colors hover:border-primary/40"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          {session.iconUrl ? (
                            <img
                              src={session.iconUrl}
                              alt=""
                              className="size-10 shrink-0 rounded-lg object-cover ring-1 ring-border"
                            />
                          ) : (
                            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary-glow ring-1 ring-primary/30">
                              <Gamepad2 className="size-5" aria-hidden="true" />
                            </div>
                          )}
                          <div>
                            <h3 className="font-semibold text-foreground">{session.game}</h3>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {session.lastPlayed}
                            </p>
                          </div>
                        </div>

                        <div className="text-right">
                          <p className="font-display text-lg font-bold text-primary-glow">
                            {session.recentHours} hrs
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {session.totalHours.toLocaleString("en-US")} hrs on record
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-secondary">
                        <div
                          className="animate-bar-fill h-full rounded-full bg-gradient-to-r from-primary to-primary-glow"
                          style={{
                            width: `${pct}%`,
                            animationDelay: `${idx * 100}ms`,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="mt-6 rounded-xl border border-dashed border-border bg-background/40 p-6 text-center">
                <Gamepad2 className="mx-auto size-8 text-muted-foreground" aria-hidden="true" />
                <p className="mt-3 text-sm font-medium text-foreground">
                  {steamCache && steamCache.privacyState !== "public"
                    ? `Steam profile is set to "${steamCache.privacyState}".`
                    : "No Steam game hours synced for this player yet."}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {steamCache && steamCache.privacyState !== "public"
                    ? "Set Game Details to Public in Steam Privacy Settings to display actual game hours."
                    : "Only the Team Owner can link or update Steam & Discord profiles."}
                </p>
              </div>
            )}

            {isOwner ? (
              <form onSubmit={(e) => void handleSteamSubmit(e)} className="mt-6 flex flex-col gap-2 sm:flex-row">
                <Input
                  placeholder="Owner: Steam URL, Steam64 ID, or vanity name"
                  value={steamInput}
                  onChange={(e) => setSteamInput(e.target.value)}
                  className="flex-1"
                />
                <Button type="submit" disabled={syncingSteam} className="btn-shimmer shrink-0">
                  <RefreshCw className={`size-4 ${syncingSteam ? "animate-spin" : ""}`} />
                  {syncingSteam ? "Syncing…" : steamCache ? "Refresh Steam" : "Sync Steam"}
                </Button>
              </form>
            ) : null}
          </section>
        </Reveal>

        {isOwner ? (
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            <Reveal delay={200}>
              <section className="h-full rounded-2xl border border-[#5865F2]/30 bg-card/85 p-6 backdrop-blur-md">
                <div className="flex items-center gap-2">
                  <DiscordIcon className="size-5 text-[#7983F5]" />
                  <h2 className="text-lg font-semibold">Owner: Sync Discord</h2>
                </div>
                <form onSubmit={(e) => void handleDiscordSubmit(e)} className="mt-4 flex flex-col gap-2 sm:flex-row">
                  <Input
                    placeholder="Discord User ID or @username"
                    value={discordInput}
                    onChange={(e) => setDiscordInput(e.target.value)}
                    className="flex-1"
                  />
                  <Button
                    type="submit"
                    disabled={syncingDiscord}
                    className="shrink-0 bg-[#5865F2] text-white hover:bg-[#4752C4]"
                  >
                    {syncingDiscord ? "Syncing…" : "Sync Discord"}
                  </Button>
                </form>
              </section>
            </Reveal>

            <Reveal delay={240}>
              <section className="h-full rounded-2xl border border-border bg-card/85 p-6 backdrop-blur-md">
                <div className="flex items-center gap-2">
                  <Quote className="size-5 text-primary-glow" aria-hidden="true" />
                  <h2 className="text-lg font-semibold">Owner: Member Quote</h2>
                </div>
                <form onSubmit={handleSaveQuote} className="mt-4 flex flex-col gap-2 sm:flex-row">
                  <Input
                    placeholder="e.g. Rush B, no stop"
                    maxLength={120}
                    value={quoteText}
                    onChange={(e) => setQuoteText(e.target.value)}
                    className="flex-1"
                  />
                  <Button type="submit" variant="outline" className="shrink-0">
                    <Save className="size-4" />
                    Save Quote
                  </Button>
                </form>
              </section>
            </Reveal>
          </div>
        ) : null}
    </div>
  );
}

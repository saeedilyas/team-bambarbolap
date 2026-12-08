import { createFileRoute, Link } from "@tanstack/react-router";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Gamepad2,
  Link2,
  LogOut,
  RefreshCw,
  Sparkles,
  Trophy,
  UserCheck,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { DiscordConnectDialog } from "@/components/discord-connect-dialog";
import { CountUp, DiscordIcon, Reveal, SpotlightCard, StatusDot } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDiscordProfile } from "@/lib/discord-profile";
import { DISCORD, getMemberBySlug } from "@/lib/team-data";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "Profile & Discord Link — Team Bambarbola" },
      {
        name: "description",
        content:
          "Connect your Discord account, sync your Steam profile, and display your actual recently played game hours.",
      },
    ],
  }),
  component: ProfilePage,
});

const LFG_PRESETS = [
  "LFG CS2 Premier",
  "In Pixel Palace VC",
  "Grinding Rob Run",
  "Down for Valorant",
  "Online",
];

function ProfilePage() {
  const { profile, linkManualDiscord, syncSteamProfile, updateProfile, disconnect } =
    useDiscordProfile();
  const [connectOpen, setConnectOpen] = useState(false);
  const [steamInput, setSteamInput] = useState(profile.steamUrl || "");
  const [syncingSteam, setSyncingSteam] = useState(false);

  useEffect(() => {
    if (profile.steamUrl && !steamInput) {
      setSteamInput(profile.steamUrl);
    }
  }, [profile.steamUrl, steamInput]);

  const linkedMember = profile.linkedMemberSlug
    ? getMemberBySlug(profile.linkedMemberSlug)
    : undefined;

  const recentTotal =
    profile.steamSummary &&
    profile.steamSummary.hoursPlayed2Wk > 0 &&
    profile.recentGames.length === 0
      ? profile.steamSummary.hoursPlayed2Wk
      : Number(profile.recentGames.reduce((sum, g) => sum + g.recentHours, 0).toFixed(1));

  const allTimeTotal = Math.round(
    profile.recentGames.reduce((sum, g) => sum + g.totalHours, 0),
  );
  const maxRecent = Math.max(...profile.recentGames.map((g) => g.recentHours), 1);

  async function handleSyncSteam(e: FormEvent) {
    e.preventDefault();
    if (!steamInput.trim()) {
      toast.error("Enter your Steam profile URL, Steam64 ID, or vanity name.");
      return;
    }
    setSyncingSteam(true);
    const res = await syncSteamProfile(steamInput.trim());
    setSyncingSteam(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    if (res.profile.privacyState !== "public") {
      toast.warning(
        `Synced ${res.profile.personaName}, but Steam Game Details are "${res.profile.privacyState}". Set Game Details to Public in Steam to show recent game hours.`,
      );
    } else {
      toast.success(
        `Synced live Steam activity for ${res.profile.personaName} (${res.profile.recentGames.length} recent games)`,
      );
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:py-16">
      <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.25em] text-primary-glow">
                Player Hub
              </p>
              <h1 className="mt-1 text-4xl font-bold sm:text-5xl">Profile & Discord</h1>
              <p className="mt-2 max-w-xl text-muted-foreground">
                Connect your Discord account and sync your public Steam profile to show your actual
                status and recently played game hours.
              </p>
            </div>
            <Button asChild variant="outline" size="sm">
              <a href={DISCORD.url} target="_blank" rel="noreferrer">
                <DiscordIcon className="text-[#7983F5]" />
                Join {DISCORD.name}
                <ExternalLink className="size-3.5" aria-hidden="true" />
              </a>
            </Button>
          </div>
        </Reveal>

        {/* Discord Connection Card */}
        <Reveal delay={80} className="mt-8">
          <div className="relative overflow-hidden rounded-2xl border border-[#5865F2]/35 bg-gradient-to-br from-[#5865F2]/15 via-card/90 to-card p-6 backdrop-blur-md sm:p-8">
            <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
              <div className="flex items-start gap-4">
                {profile.avatarUrl ? (
                  <img
                    src={profile.avatarUrl}
                    alt={profile.displayName || "Profile avatar"}
                    className="size-16 rounded-2xl object-cover ring-2 ring-[#5865F2]/60"
                  />
                ) : (
                  <div className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-[#5865F2]/20 text-[#7983F5] ring-1 ring-[#5865F2]/50">
                    <DiscordIcon className="size-8" />
                  </div>
                )}

                <div>
                  {profile.connected ? (
                    <>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-2xl font-bold">{profile.displayName}</h2>
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
                          <CheckCircle2 className="size-3" aria-hidden="true" />
                          Discord Connected
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">
                        @{profile.username} •{" "}
                        {profile.authMethod === "oauth"
                          ? "Verified via Discord OAuth"
                          : "Linked Handle"}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <span className="rounded-md border border-border bg-background/60 px-2.5 py-1 text-xs text-foreground">
                          {profile.discordActivity
                            ? `Discord: ${profile.discordActivity}`
                            : profile.discordStatus
                              ? `Discord: ${profile.discordStatus}`
                              : `Status: ${profile.lfgStatus}`}
                        </span>
                        {profile.steamSummary ? (
                          <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background/60 px-2.5 py-1 text-xs text-foreground">
                            <StatusDot status={profile.steamSummary.onlineState} />
                            Steam: {profile.steamSummary.stateMessage}
                          </span>
                        ) : null}
                        {linkedMember ? (
                          <Link
                            to="/members/$slug"
                            params={{ slug: linkedMember.slug }}
                            className="inline-flex items-center gap-1 rounded-md border border-primary/40 bg-primary/15 px-2.5 py-1 text-xs font-medium text-primary-glow hover:bg-primary/25"
                          >
                            <UserCheck className="size-3.5" aria-hidden="true" />
                            Roster: {linkedMember.name}
                          </Link>
                        ) : null}
                      </div>
                    </>
                  ) : (
                    <>
                      <h2 className="text-2xl font-bold">Connect your Discord & Steam</h2>
                      <p className="mt-1 max-w-lg text-sm text-muted-foreground">
                        Link your Discord handle to auto-fill applications and connect your Steam
                        profile to display real recently played game hours.
                      </p>
                    </>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap gap-2">
                {profile.connected ? (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setConnectOpen(true)}
                    >
                      <Link2 className="size-4" />
                      Switch / Edit
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        void disconnect();
                        toast.info("Discord account disconnected");
                      }}
                    >
                      <LogOut className="size-4" />
                      Disconnect
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    size="lg"
                    onClick={() => setConnectOpen(true)}
                    className="btn-shimmer bg-[#5865F2] text-white shadow-glow hover:bg-[#4752C4]"
                  >
                    <DiscordIcon />
                    Connect Discord
                    <Sparkles className="size-4" />
                  </Button>
                )}
              </div>
            </div>

            {profile.connected ? (
              <div className="mt-6 border-t border-border/60 pt-5">
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Quick Squad Status
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {LFG_PRESETS.map((status) => {
                    const active = profile.lfgStatus === status;
                    return (
                      <button
                        key={status}
                        type="button"
                        onClick={() => {
                          updateProfile({ lfgStatus: status });
                          toast.success(`Status set to "${status}"`);
                        }}
                        className={`rounded-full border px-3 py-1 text-xs font-medium transition-all ${
                          active
                            ? "border-primary bg-primary/20 text-primary-glow shadow-[0_0_16px_-4px_var(--primary)]"
                            : "border-border bg-background/50 text-muted-foreground hover:border-primary/40 hover:text-foreground"
                        }`}
                      >
                        {status}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>
        </Reveal>

        {/* Quick Stats */}
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <Reveal delay={120}>
            <SpotlightCard className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Recent Hours (2 Weeks)</span>
                <Clock className="size-4 text-primary-glow" aria-hidden="true" />
              </div>
              <p className="mt-2 font-display text-2xl font-bold">
                {profile.steamSummary ? (
                  <CountUp value={recentTotal} decimals={1} suffix=" hrs" />
                ) : (
                  <span className="text-base font-medium text-muted-foreground">Not synced</span>
                )}
              </p>
            </SpotlightCard>
          </Reveal>
          <Reveal delay={170}>
            <SpotlightCard className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Total Tracked Hours</span>
                <Trophy className="size-4 text-primary-glow" aria-hidden="true" />
              </div>
              <p className="mt-2 font-display text-2xl font-bold">
                {profile.recentGames.length > 0 ? (
                  <CountUp value={allTimeTotal} suffix=" hrs" />
                ) : (
                  <span className="text-base font-medium text-muted-foreground">Not synced</span>
                )}
              </p>
            </SpotlightCard>
          </Reveal>
          <Reveal delay={220}>
            <SpotlightCard className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Recently Played Games</span>
                <Gamepad2 className="size-4 text-primary-glow" aria-hidden="true" />
              </div>
              <p className="mt-2 font-display text-2xl font-bold">
                {profile.steamSummary ? (
                  <CountUp value={profile.recentGames.length} />
                ) : (
                  <span className="text-base font-medium text-muted-foreground">—</span>
                )}
              </p>
            </SpotlightCard>
          </Reveal>
        </div>

        {/* Steam Sync + Actual Recently Played Games */}
        <div className="mt-8 grid gap-6 lg:grid-cols-5">
          <Reveal delay={180} className="lg:col-span-3">
            <section className="h-full rounded-2xl border border-border bg-card/85 p-6 backdrop-blur-md">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-xl font-semibold">Your Recently Played Games</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {profile.steamSummary
                      ? `Live data from Steam (${profile.steamSummary.personaName}) • Auto-refreshes every 10 mins`
                      : "Sync your Steam profile to load actual 2-week & lifetime game hours."}
                  </p>
                </div>
                {profile.steamSummary ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={syncingSteam}
                    onClick={() => void handleSyncSteam({ preventDefault: () => {} } as FormEvent)}
                  >
                    <RefreshCw className={`size-3.5 ${syncingSteam ? "animate-spin" : ""}`} />
                    Refresh
                  </Button>
                ) : null}
              </div>

              {profile.recentGames.length > 0 ? (
                <div className="mt-5 space-y-4">
                  {profile.recentGames.map((session, idx) => {
                    const pct = Math.max(8, Math.round((session.recentHours / maxRecent) * 100));
                    return (
                      <div
                        key={session.game}
                        className="rounded-xl border border-border/80 bg-background/50 p-4"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            {session.iconUrl ? (
                              <img
                                src={session.iconUrl}
                                alt=""
                                className="size-10 shrink-0 rounded-lg object-cover ring-1 ring-border"
                              />
                            ) : (
                              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary-glow">
                                <Gamepad2 className="size-5" aria-hidden="true" />
                              </div>
                            )}
                            <div>
                              <h3 className="font-semibold">{session.game}</h3>
                              <p className="mt-0.5 text-xs text-muted-foreground">
                                {session.lastPlayed}
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="font-display text-base font-bold text-primary-glow">
                              {session.recentHours} hrs
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {session.totalHours.toLocaleString("en-US")} hrs total
                            </p>
                          </div>
                        </div>
                        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-secondary">
                          <div
                            className="animate-bar-fill h-full rounded-full bg-gradient-to-r from-primary to-primary-glow"
                            style={{ width: `${pct}%`, animationDelay: `${idx * 90}ms` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="mt-6 rounded-xl border border-dashed border-border bg-background/40 p-8 text-center">
                  <Gamepad2 className="mx-auto size-9 text-muted-foreground" aria-hidden="true" />
                  <p className="mt-3 text-sm font-medium">
                    {profile.steamSummary && profile.steamSummary.privacyState !== "public"
                      ? `Your Steam profile is "${profile.steamSummary.privacyState}".`
                      : "No Steam activity synced yet"}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {profile.steamSummary && profile.steamSummary.privacyState !== "public"
                      ? "Set Game Details to Public in Steam Privacy Settings, then click Refresh."
                      : "Enter your Steam profile URL, Steam64 ID, or vanity name on the right to fetch real hours."}
                  </p>
                </div>
              )}
            </section>
          </Reveal>

          <Reveal delay={240} className="space-y-6 lg:col-span-2">
            <section className="rounded-2xl border border-border bg-card/85 p-6 backdrop-blur-md">
              <h2 className="text-lg font-semibold">Sync Steam Activity</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Fetches your real online status, 2-week playtime, and recently played games from
                Steam.
              </p>
              <form onSubmit={(e) => void handleSyncSteam(e)} className="mt-4 space-y-3">
                <Input
                  placeholder="https://steamcommunity.com/id/yourname"
                  value={steamInput}
                  onChange={(e) => setSteamInput(e.target.value)}
                />
                <Button type="submit" disabled={syncingSteam} className="w-full btn-shimmer">
                  <RefreshCw className={`size-4 ${syncingSteam ? "animate-spin" : ""}`} />
                  {syncingSteam ? "Fetching from Steam…" : "Sync Steam Hours"}
                </Button>
              </form>
              <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
                Note: Your Steam Profile &amp; Game Details must be set to <strong>Public</strong>{" "}
                for Steam to return your recent game hours.
              </p>
            </section>
          </Reveal>
        </div>
      <DiscordConnectDialog
        open={connectOpen}
        onOpenChange={setConnectOpen}
        onConnected={() => {
          if (!profile.connected) {
            void linkManualDiscord({
              username: profile.username,
              displayName: profile.displayName,
            });
          }
        }}
      />
    </div>
  );
}

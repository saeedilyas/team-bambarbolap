import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  ClipboardList,
  Clock,
  MessageCircle,
  Swords,
} from "lucide-react";
import { useState } from "react";

import { CrownLogo } from "@/components/crown-logo";

import { DiscordConnectDialog } from "@/components/discord-connect-dialog";
import { GameCard } from "@/components/game-card";
import { MemberCard } from "@/components/member-card";
import { CountUp, DiscordIcon, Reveal, SpotlightCard } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { useDiscordProfile, useGlobalMemberProfilesSync } from "@/lib/discord-profile";
import { useSiteConfig } from "@/lib/site-config-store";
import { games } from "@/lib/team-data";

const description =
  "Team Bambarbola is a gaming team of old friends playing Counter-Strike 2, Rob Run and more. Meet the members and apply to join.";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Team Bambarbola — Gaming team" },
      { name: "description", content: description },
      { property: "og:title", content: "Team Bambarbola — Gaming team" },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const steps = [
  {
    icon: ClipboardList,
    title: "Send your application",
    text: "Fill in the short form. It takes about two minutes.",
  },
  {
    icon: MessageCircle,
    title: "We get in touch",
    text: "The team reads every application and contacts you on Discord.",
  },
  {
    icon: Swords,
    title: "Play a trial session",
    text: "Join us for a few matches and see if we are a good fit.",
  },
];

function Index() {
  useGlobalMemberProfilesSync();
  const { profile } = useDiscordProfile();
  const { config, crewMembers } = useSiteConfig();
  const [connectOpen, setConnectOpen] = useState(false);

  const mostPlayed = games.filter((g) => g.mostPlayed);

  const stats = [
    { value: crewMembers.length, suffix: "", label: "Crew Members" },
    { value: games.length, suffix: "+", label: "Games we play" },
  ];

  return (
    <>
      <section className="relative overflow-hidden border-b border-border">
        {/* Split Hero Banner: CS2 (Left) | Divider | Rob Run Agent (Right) */}
        <div aria-hidden="true" className="absolute inset-0 grid grid-cols-2">
          <div className="relative overflow-hidden">
            <img
              src="/images/cs2-hero.jpg"
              alt=""
              className="h-full w-full object-cover object-center opacity-45 scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-background/85 via-background/45 to-background/80" />
            <span className="absolute bottom-4 left-4 hidden rounded-full border border-white/10 bg-background/60 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.22em] text-foreground/70 backdrop-blur-md sm:inline-block">
              Counter-Strike 2
            </span>
          </div>
          <div className="relative overflow-hidden">
            <img
              src="/images/rob-run-agent.jpg"
              alt=""
              className="h-full w-full object-cover object-center opacity-45 scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-l from-background/85 via-background/45 to-background/80" />
            <span className="absolute bottom-4 right-4 hidden rounded-full border border-white/10 bg-background/60 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.22em] text-foreground/70 backdrop-blur-md sm:inline-block">
              Rob Run Agent
            </span>
          </div>
        </div>

        {/* Center Glowing Divider */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-gradient-to-b from-transparent via-primary/80 to-transparent shadow-[0_0_22px_2px_var(--primary)]"
        />

        {/* Dark Scrim + Royal Gold Glow */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-background/70 via-background/40 to-background"
        />
        <div aria-hidden="true" className="hero-glow animate-aurora absolute inset-0" />
        <div aria-hidden="true" className="hero-horizon absolute inset-x-0 bottom-0 h-px" />

        <div className="relative mx-auto flex max-w-5xl flex-col items-center px-4 pb-28 pt-24 text-center sm:pt-32">
          <div className="relative flex w-full items-center justify-center py-6 sm:py-10">
            <span
              aria-hidden="true"
              className="pointer-events-none select-none whitespace-nowrap font-display text-[clamp(2.8rem,13vw,8.5rem)] font-black uppercase leading-none tracking-[0.16em] text-foreground/[0.08]"
            >
              {config.teamWord}
            </span>
            <div className="animate-float-slow absolute">
              <div
                aria-hidden="true"
                className="absolute inset-0 rounded-full bg-primary/40 blur-2xl"
              />
              <CrownLogo
                alt="Team Bambarbola Crown"
                className="relative size-24 drop-shadow-[0_0_28px_var(--primary)] sm:size-28"
              />
            </div>
          </div>

          <Reveal delay={80}>
            <p className="mt-4 text-sm uppercase tracking-[0.3em] text-primary-glow">Team</p>
            <h1 className="text-gradient mt-2 text-5xl font-bold sm:text-7xl">{config.teamWord}</h1>
          </Reveal>

          <Reveal delay={150}>
            <p className="mt-6 max-w-xl text-lg text-muted-foreground">
              Old friends first, a team second. We queue together, win together and laugh about
              the rounds we throw.
            </p>
          </Reveal>

          <Reveal delay={210}>
            <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
              <Button asChild size="lg" className="btn-shimmer shadow-glow">
                <Link to="/apply">
                  Apply to Join the Team
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
              {profile.connected ? (
                <Button asChild size="lg" variant="outline" className="border-[#5865F2]/40 bg-[#5865F2]/10">
                  <Link to="/profile">
                    <DiscordIcon className="text-[#7983F5]" />
                    @{profile.username}
                  </Link>
                </Button>
              ) : (
                <Button
                  type="button"
                  size="lg"
                  variant="outline"
                  onClick={() => setConnectOpen(true)}
                  className="border-[#5865F2]/40 bg-[#5865F2]/10 hover:bg-[#5865F2]/20"
                >
                  <DiscordIcon className="text-[#7983F5]" />
                  Connect Discord
                </Button>
              )}
              <Button asChild size="lg" variant="ghost">
                <Link to="/members">Meet the members</Link>
              </Button>
            </div>
          </Reveal>

          <Reveal delay={270} className="mt-16 w-full max-w-sm">
            <dl className="grid grid-cols-2 gap-4">
              {stats.map((s) => (
                <div
                  key={s.label}
                  className="rounded-xl border border-border bg-card/65 px-3 py-4 backdrop-blur-md transition-colors hover:border-primary/40"
                >
                  <dd className="font-display text-3xl font-semibold text-foreground">
                    <CountUp value={s.value} suffix={s.suffix} />
                  </dd>
                  <dt className="mt-1 text-xs text-muted-foreground">{s.label}</dt>
                </div>
              ))}
            </dl>
          </Reveal>
        </div>
      </section>

      <Reveal>
        <section className="mx-auto max-w-3xl px-4 pt-20 text-center">
          <h2 className="text-3xl font-semibold">Our story</h2>
          <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
            Team Bambarbola started as a group of old friends who never stopped playing together.
            One day we put a name and a crown on it, and the friendship became a team.
          </p>
        </section>
      </Reveal>

      <section className="mx-auto max-w-6xl px-4 py-20">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-3xl font-semibold">Most played games</h2>
              <p className="mt-2 text-muted-foreground">Where you will find us most nights.</p>
            </div>
            <Link
              to="/games"
              className="inline-flex items-center gap-1 text-sm text-primary-glow hover:underline"
            >
              All games <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </Reveal>
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {mostPlayed.map((g, i) => (
            <Reveal key={g.name} delay={i * 90}>
              <GameCard game={g} large />
            </Reveal>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-20">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-3xl font-semibold">Members</h2>
              <p className="mt-2 text-muted-foreground">
                Click any player to view their profile and sync Steam game hours.
              </p>
            </div>
            <Link
              to="/members"
              className="inline-flex items-center gap-1 text-sm text-primary-glow hover:underline"
            >
              Full list <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </Reveal>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {crewMembers.slice(0, 6).map((m, i) => (
            <Reveal key={m.slug} delay={i * 60}>
              <MemberCard member={m} />
            </Reveal>
          ))}
        </div>
      </section>

      <section className="border-t border-border bg-card/40">
        <div className="mx-auto max-w-6xl px-4 py-20">
          <Reveal>
            <h2 className="text-3xl font-semibold">How to join</h2>
          </Reveal>
          <ol className="mt-8 grid gap-5 md:grid-cols-3">
            {steps.map((s, i) => (
              <Reveal key={s.title} delay={i * 90}>
                <SpotlightCard className="h-full p-6">
                  <div className="flex items-center gap-3">
                    <div className="flex size-9 items-center justify-center rounded-lg bg-primary/15 text-primary-glow">
                      <s.icon className="size-4" aria-hidden="true" />
                    </div>
                    <span className="text-xs font-medium text-muted-foreground">
                      Step {i + 1}
                    </span>
                  </div>
                  <h3 className="mt-4 text-lg font-semibold">{s.title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{s.text}</p>
                </SpotlightCard>
              </Reveal>
            ))}
          </ol>
          <Reveal delay={200}>
            <Button asChild size="lg" className="btn-shimmer mt-10 shadow-glow">
              <Link to="/apply">Apply to Join the Team</Link>
            </Button>
          </Reveal>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-20">
        <Reveal>
          <div className="relative overflow-hidden rounded-2xl border border-[#5865F2]/40 bg-gradient-to-r from-[#5865F2]/15 via-primary/10 to-card p-8">
            <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
              <div className="flex min-w-0 items-start gap-4">
                <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-[#5865F2]/20 text-[#7983F5] ring-1 ring-[#5865F2]/40">
                  <DiscordIcon className="size-6" />
                </div>
                <div>
                  <h2 className="text-2xl font-semibold">Find us on Discord</h2>
                  <p className="mt-2 text-muted-foreground">
                    {config.teamName} hangs out in {config.discordName}. Link your Discord account and sync
                    your Steam profile to show your live hours.
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <Button
                  type="button"
                  size="lg"
                  onClick={() => setConnectOpen(true)}
                  className="bg-[#5865F2] text-white hover:bg-[#4752C4]"
                >
                  <DiscordIcon />
                  {profile.connected ? "Manage Link" : "Link Account"}
                </Button>
                <Button asChild size="lg" variant="outline">
                  <a href={config.discordUrl} target="_blank" rel="noreferrer">
                    <Clock className="size-4" aria-hidden="true" />
                    Join {config.discordName}
                  </a>
                </Button>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      <DiscordConnectDialog open={connectOpen} onOpenChange={setConnectOpen} />
    </>
  );
}

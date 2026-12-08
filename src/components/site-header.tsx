import { Link } from "@tanstack/react-router";
import { Megaphone, Settings, User, X } from "lucide-react";
import { useEffect, useState } from "react";

import { CrownLogo } from "@/components/crown-logo";
import { DiscordConnectDialog } from "@/components/discord-connect-dialog";
import { DiscordIcon } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { useDiscordProfile } from "@/lib/discord-profile";
import { getHighlightsState } from "@/lib/highlights-store";
import { useSiteConfig } from "@/lib/site-config-store";

const linkClass =
  "rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground";
const activeProps = { className: "text-foreground font-medium" };

function NavLinks({ signedIn }: { signedIn: boolean }) {
  return (
    <>
      <Link to="/" className={linkClass} activeProps={activeProps} activeOptions={{ exact: true }}>
        Home
      </Link>
      <Link to="/members" className={linkClass} activeProps={activeProps}>
        Members
      </Link>
      <Link to="/games" className={linkClass} activeProps={activeProps}>
        Games
      </Link>
      <Link to="/announcements" className={linkClass} activeProps={activeProps}>
        Announcements
      </Link>
      <Link to="/highlights" className={linkClass} activeProps={activeProps}>
        Highlights
      </Link>
      <Link to="/chat" className={linkClass} activeProps={activeProps}>
        Live Chat
      </Link>
      <Link to="/profile" className={linkClass} activeProps={activeProps}>
        Profile
      </Link>
      {signedIn ? (
        <Link to="/admin" className={linkClass} activeProps={activeProps}>
          Owner Settings
        </Link>
      ) : null}
    </>
  );
}

export function SiteHeader({ signedIn, onSignOut }: { signedIn: boolean; onSignOut: () => void }) {
  const { profile } = useDiscordProfile();
  const { config } = useSiteConfig();
  const [connectOpen, setConnectOpen] = useState(false);
  const [bar, setBar] = useState<{ enabled: boolean; text: string }>({ enabled: false, text: "" });
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const load = () => {
      void getHighlightsState().then((s) => setBar(s.announcementBar));
    };
    load();
    window.addEventListener("bambarbola:highlights-updated", load);
    return () => window.removeEventListener("bambarbola:highlights-updated", load);
  }, []);

  return (
    <>
      {bar.enabled && bar.text && !dismissed ? (
        <div className="border-b border-primary/30 bg-primary/15 px-4 py-2 text-center text-xs font-medium text-foreground">
          <div className="mx-auto flex max-w-6xl items-center justify-center gap-2">
            <Megaphone className="size-3.5 shrink-0 text-primary-glow" aria-hidden="true" />
            <span>{bar.text}</span>
            <button
              type="button"
              aria-label="Dismiss announcement"
              onClick={() => setDismissed(true)}
              className="ml-2 text-muted-foreground hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          </div>
        </div>
      ) : null}
      <header className="sticky top-0 z-40 border-b border-border/80 bg-background/75 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
          <Link to="/" className="group flex min-w-0 items-center gap-2.5">
            <CrownLogo
              alt=""
              className="size-8 shrink-0 drop-shadow-[0_0_10px_var(--primary)] transition-transform duration-300 group-hover:scale-110"
            />
            <span className="truncate font-display text-lg font-semibold tracking-tight">
              {config.teamName}
            </span>
          </Link>
          <nav aria-label="Main" className="hidden items-center md:flex">
            <NavLinks signedIn={signedIn} />
          </nav>
          <div className="flex shrink-0 items-center gap-2">
            {profile.connected ? (
              <Link
                to="/profile"
                className="inline-flex h-8 items-center gap-2 rounded-full border border-[#5865F2]/40 bg-[#5865F2]/15 px-3 text-xs font-medium text-foreground transition-colors hover:border-[#5865F2]/70 hover:bg-[#5865F2]/25"
              >
                {profile.avatarUrl ? (
                  <img
                    src={profile.avatarUrl}
                    alt=""
                    className="size-4 rounded-full object-cover"
                  />
                ) : (
                  <DiscordIcon className="size-3.5 text-[#7983F5]" />
                )}
                <span className="max-w-24 truncate">@{profile.username}</span>
                <span className="size-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
              </Link>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setConnectOpen(true)}
                className="gap-1.5 border-[#5865F2]/40 bg-[#5865F2]/10 text-xs hover:border-[#5865F2]/70 hover:bg-[#5865F2]/20"
              >
                <DiscordIcon className="size-3.5 text-[#7983F5]" />
                <span className="hidden sm:inline">Connect Discord</span>
                <span className="sm:hidden">Discord</span>
              </Button>
            )}
            {signedIn ? (
              <>
                <Button asChild variant="outline" size="sm" className="gap-1.5">
                  <Link to="/admin">
                    <Settings className="size-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Owner Settings</span>
                    <span className="sm:hidden">Owner</span>
                  </Link>
                </Button>
                <Button variant="ghost" size="sm" onClick={onSignOut}>
                  Sign out
                </Button>
              </>
            ) : null}
            <Button asChild size="sm" className="btn-shimmer shadow-glow">
              <Link to="/apply">Apply to Join</Link>
            </Button>
          </div>
        </div>
        <nav
          aria-label="Main mobile"
          className="flex items-center justify-center overflow-x-auto border-t border-border md:hidden"
        >
          <NavLinks signedIn={signedIn} />
        </nav>
      </header>
      <DiscordConnectDialog open={connectOpen} onOpenChange={setConnectOpen} />
    </>
  );
}

export function SiteFooter({ signedIn }: { signedIn: boolean }) {
  const { config } = useSiteConfig();
  return (
    <footer className="border-t border-border bg-card/20">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-muted-foreground sm:flex-row">
        <div className="flex items-center gap-2">
          <CrownLogo alt="" className="size-5 shrink-0" />
          <span>{config.teamName}</span>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-5">
          <Link to="/members" className="hover:text-foreground">
            Members
          </Link>
          <Link to="/games" className="hover:text-foreground">
            Games
          </Link>
          <Link to="/profile" className="inline-flex items-center gap-1 hover:text-foreground">
            <User className="size-3.5" aria-hidden="true" />
            Profile
          </Link>
          <Link to="/apply" className="hover:text-foreground">
            Apply
          </Link>
          <a href={config.discordUrl} target="_blank" rel="noreferrer" className="hover:text-foreground">
            Discord
          </a>
          {signedIn ? (
            <Link to="/admin" className="hover:text-foreground">
              Applications
            </Link>
          ) : (
            <Link to="/auth" className="hover:text-foreground">
              Owner sign in
            </Link>
          )}
        </div>
      </div>
    </footer>
  );
}

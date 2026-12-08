import { createFileRoute, Link } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useMemo, useState } from "react";

import { MemberCard } from "@/components/member-card";
import { Reveal } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useGlobalMemberProfilesSync } from "@/lib/discord-profile";
import { useSiteConfig } from "@/lib/site-config-store";

const description = "Meet the members of Team Bambarbola, the players who wear the crown.";

export const Route = createFileRoute("/members")({
  head: () => ({
    meta: [
      { title: "Members — Team Bambarbola" },
      { name: "description", content: description },
      { property: "og:title", content: "Members — Team Bambarbola" },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MembersPage,
});

function MembersPage() {
  useGlobalMemberProfilesSync();
  const { crewMembers } = useSiteConfig();
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return crewMembers;
    return crewMembers.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        (m.role?.toLowerCase().includes(q) ?? false) ||
        (m.mainGame?.toLowerCase().includes(q) ?? false),
    );
  }, [query, crewMembers]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-16">
      <Reveal>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-4xl font-bold sm:text-5xl">Members</h1>
              <p className="mt-3 max-w-xl text-muted-foreground">
                {crewMembers.length} players currently wear the crown. Click any member to open their
                profile and view synced Steam &amp; Discord activity.
              </p>
            </div>
            <div className="relative w-full sm:max-w-xs">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                placeholder="Search player…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
        </Reveal>

        {filtered.length === 0 ? (
          <div className="mt-10 rounded-xl border border-border bg-card/60 p-10 text-center">
            <p className="text-muted-foreground">No crew members match "{query}".</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={() => setQuery("")}
            >
              Reset search
            </Button>
          </div>
        ) : (
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((m) => (
              <MemberCard key={m.name} member={m} />
            ))}
          </div>
        )}

        <Reveal delay={120}>
          <div className="mt-12 rounded-xl border border-border bg-card p-8 text-center">
            <h2 className="text-2xl font-semibold">Want your name on this list?</h2>
            <p className="mx-auto mt-2 max-w-md text-muted-foreground">
              Anyone can apply, but spots are limited. We review every application and only accept
              the players who fit the team.
            </p>
            <Button asChild className="btn-shimmer mt-6 shadow-glow">
              <Link to="/apply">Apply to Join the Team</Link>
            </Button>
          </div>
        </Reveal>
      </div>
  );
}

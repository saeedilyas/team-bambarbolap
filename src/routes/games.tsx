import { createFileRoute } from "@tanstack/react-router";

import { GameCard } from "@/components/game-card";
import { Reveal } from "@/components/motion";
import { games } from "@/lib/team-data";

const description =
  "The games Team Bambarbola plays: Counter-Strike 2 and Rob Run most of all, plus a few favourites on the side.";

export const Route = createFileRoute("/games")({
  head: () => ({
    meta: [
      { title: "Games — Team Bambarbola" },
      { name: "description", content: description },
      { property: "og:title", content: "Games — Team Bambarbola" },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: GamesPage,
});

function GamesPage() {
  const mostPlayed = games.filter((g) => g.mostPlayed);
  const others = games.filter((g) => !g.mostPlayed);

  return (
    <div className="mx-auto max-w-6xl px-4 py-16">
      <Reveal>
          <h1 className="text-4xl font-bold sm:text-5xl">Games we play</h1>
          <p className="mt-3 max-w-xl text-muted-foreground">
            Two games get most of our hours. The rest keep things fun.
          </p>
        </Reveal>

        <Reveal delay={80}>
          <h2 className="mt-12 text-2xl font-semibold">Most played</h2>
        </Reveal>
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          {mostPlayed.map((g, i) => (
            <Reveal key={g.name} delay={i * 90}>
              <GameCard game={g} large />
            </Reveal>
          ))}
        </div>

        <Reveal delay={120}>
          <h2 className="mt-14 text-2xl font-semibold">Also in rotation</h2>
        </Reveal>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {others.map((g, i) => (
            <Reveal key={g.name} delay={i * 70}>
              <GameCard game={g} />
            </Reveal>
          ))}
        </div>
      </div>
  );
}

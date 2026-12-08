import { Clock, Flame, Gamepad2, Users } from "lucide-react";

import { SpotlightCard } from "@/components/motion";
import { getGameCrewStats, type Game } from "@/lib/team-data";

export function GameCard({ game, large = false }: { game: Game; large?: boolean }) {
  const stats = getGameCrewStats(game.name);

  return (
    <SpotlightCard className="h-full">
      <article className="relative flex h-full flex-col justify-between overflow-hidden">
        <div>
          <div className={`relative w-full overflow-hidden bg-muted ${large ? "aspect-[16/9]" : "aspect-[16/9]"}`}>
            <img
              src={game.image}
              alt={game.name}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-card via-card/30 to-transparent"
            />
            <div className="absolute inset-x-4 top-3 flex items-center justify-between gap-2">
              <span className="inline-flex size-8 items-center justify-center rounded-lg border border-white/15 bg-background/70 text-primary-glow backdrop-blur-md">
                <Gamepad2 className="size-4" aria-hidden="true" />
              </span>
              {game.mostPlayed ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-primary/50 bg-background/80 px-2.5 py-1 text-xs font-medium text-primary-glow backdrop-blur-md shadow-[0_0_20px_-6px_var(--primary)]">
                  <Flame className="size-3" aria-hidden="true" />
                  Most played
                </span>
              ) : null}
            </div>
          </div>

          <div className={`px-6 pb-5 pt-4 ${large ? "sm:px-7 sm:pb-6" : ""}`}>
            <p className="text-xs uppercase tracking-widest text-primary-glow/85">{game.genre}</p>
            <h3 className={`mt-1 font-semibold ${large ? "text-2xl" : "text-lg"}`}>{game.name}</h3>
            <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">{game.description}</p>
          </div>
        </div>

        {stats.recentHours > 0 || stats.activePlayers > 0 ? (
          <div className="mx-6 mb-5 flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="size-3.5 text-primary-glow" aria-hidden="true" />
              <strong className="font-semibold text-foreground">{stats.recentHours}h</strong>
              <span>crew / 2w</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users className="size-3.5 text-primary-glow" aria-hidden="true" />
              <strong className="font-semibold text-foreground">{stats.activePlayers}</strong>
              <span>active players</span>
            </span>
          </div>
        ) : null}
      </article>
    </SpotlightCard>
  );
}

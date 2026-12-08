import { createFileRoute } from "@tanstack/react-router";
import { Film, Plus, Trash2, Upload } from "lucide-react";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { toast } from "sonner";

import { Reveal, SpotlightCard } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  addClip,
  deleteClip,
  getHighlightsState,
  reactToClip,
  type ClipItem,
  type HighlightsState,
  type ReactionKey,
} from "@/lib/highlights-store";
import { useOwnerSession } from "@/lib/owner-auth";
import { mainGameOptions, members } from "@/lib/team-data";

export const Route = createFileRoute("/highlights")({
  head: () => ({
    meta: [
      { title: "Announcements & Highlights — Team Bambarbola" },
      {
        name: "description",
        content: "Team Bambarbola announcements, clutch clips, and highlights.",
      },
    ],
  }),
  component: HighlightsPage,
});

function getYouTubeEmbedUrl(raw: string): string | null {
  const match = raw.match(
    /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{6,})/,
  );
  return match?.[1] ? `https://www.youtube.com/embed/${match[1]}` : null;
}

function getStreamableEmbedUrl(raw: string): string | null {
  const match = raw.match(/streamable\.com\/(?:e\/)?([a-zA-Z0-9]+)/);
  return match?.[1] ? `https://streamable.com/e/${match[1]}` : null;
}

const REACTIONS: { key: ReactionKey; emoji: string; label: string }[] = [
  { key: "fire", emoji: "🔥", label: "Fire" },
  { key: "aim", emoji: "🎯", label: "Crisp Aim" },
  { key: "skull", emoji: "💀", label: "Destroyed" },
  { key: "crown", emoji: "👑", label: "Clutch King" },
];

function HighlightsPage() {
  const isOwner = useOwnerSession();
  const [state, setState] = useState<HighlightsState>({
    announcementBar: { enabled: false, text: "" },
    announcements: [],
    clips: [],
  });

  // New Clip (Everyone)
  const [clipTitle, setClipTitle] = useState("");
  const [clipPlayer, setClipPlayer] = useState(members[0]?.name ?? "swaka");
  const [clipGame, setClipGame] = useState(mainGameOptions[0] ?? "Counter-Strike 2");
  const [sourceType, setSourceType] = useState<ClipItem["sourceType"]>("youtube");
  const [clipUrl, setClipUrl] = useState("");
  const [postingClip, setPostingClip] = useState(false);

  useEffect(() => {
    void getHighlightsState().then(setState);
  }, []);

  function handleVideoFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      toast.error("For direct file upload, keep clips under 4 MB (or use YouTube / Streamable).");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setClipUrl(reader.result);
        toast.success(`Loaded ${file.name}`);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handlePostClip(e: FormEvent) {
    e.preventDefault();
    if (!clipTitle.trim() || !clipUrl.trim()) {
      toast.error("Enter a clip title and link/video.");
      return;
    }
    setPostingClip(true);
    const next = await addClip({
      data: {
        title: clipTitle,
        player: clipPlayer,
        game: clipGame,
        sourceType,
        url: clipUrl,
      },
    });
    setState(next);
    setClipTitle("");
    setClipUrl("");
    setPostingClip(false);
    toast.success("Clip added to Highlights!");
  }

  async function handleReact(id: string, reaction: ReactionKey) {
    const next = await reactToClip({ data: { id, reaction } });
    setState(next);
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:py-16">
      <Reveal>
        <div className="flex items-center gap-2.5">
          <Film className="size-7 text-primary-glow" aria-hidden="true" />
          <h1 className="text-4xl font-bold sm:text-5xl">Clutches &amp; Highlights</h1>
        </div>
        <p className="mt-3 max-w-xl text-muted-foreground">
          The best clutches, aces, and highlights from Team Bambarbola.
        </p>
      </Reveal>

      {/* Clutches & Highlights Section */}
      <section className="mt-8">

        <form
          onSubmit={(e) => void handlePostClip(e)}
          className="mt-5 space-y-4 rounded-xl border border-border bg-card p-6"
        >
          <p className="text-sm font-semibold">Add a Clutch or Highlight</p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="clip-title">Clip title</Label>
              <Input
                id="clip-title"
                placeholder="e.g. 1v4 Mirage A-site clutch"
                value={clipTitle}
                onChange={(e) => setClipTitle(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="clip-player">Player</Label>
              <select
                id="clip-player"
                value={clipPlayer}
                onChange={(e) => setClipPlayer(e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm outline-hidden focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {members.map((m) => (
                  <option key={m.slug} value={m.name} className="bg-popover">
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="clip-game">Game</Label>
              <select
                id="clip-game"
                value={clipGame}
                onChange={(e) => setClipGame(e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm outline-hidden focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {mainGameOptions.map((g) => (
                  <option key={g} value={g} className="bg-popover">
                    {g}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { key: "youtube", label: "YouTube" },
                { key: "streamable", label: "Streamable" },
                { key: "video", label: "Upload / Video URL" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => {
                  setSourceType(opt.key);
                  setClipUrl("");
                }}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  sourceType === opt.key
                    ? "border-primary bg-primary/20 text-primary-glow"
                    : "border-border bg-background/50 text-muted-foreground hover:text-foreground"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <Input
              placeholder={
                sourceType === "youtube"
                  ? "https://www.youtube.com/watch?v=..."
                  : sourceType === "streamable"
                    ? "https://streamable.com/..."
                    : "Paste .mp4 URL or upload a short clip"
              }
              value={clipUrl}
              onChange={(e) => setClipUrl(e.target.value)}
              className="flex-1"
            />
            {sourceType === "video" ? (
              <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-md border border-input bg-background px-3 py-2 text-xs font-medium hover:bg-accent">
                <Upload className="size-3.5" aria-hidden="true" />
                Upload Video
                <input type="file" accept="video/*" className="hidden" onChange={handleVideoFile} />
              </label>
            ) : null}
            <Button type="submit" disabled={postingClip} className="btn-shimmer shrink-0 shadow-glow">
              <Plus className="size-4" />
              {postingClip ? "Adding…" : "Post Clip"}
            </Button>
          </div>
        </form>

        {state.clips.length === 0 ? (
          <p className="mt-6 rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
            No clips yet — post the first clutch above!
          </p>
        ) : (
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            {state.clips.map((clip) => {
              const yt = clip.sourceType === "youtube" ? getYouTubeEmbedUrl(clip.url) : null;
              const st = clip.sourceType === "streamable" ? getStreamableEmbedUrl(clip.url) : null;

              return (
                <SpotlightCard key={clip.id} className="overflow-hidden">
                  <div className="aspect-video w-full bg-black/60">
                    {yt ? (
                      <iframe
                        src={yt}
                        title={clip.title}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        className="h-full w-full border-0"
                      />
                    ) : st ? (
                      <iframe
                        src={st}
                        title={clip.title}
                        allowFullScreen
                        className="h-full w-full border-0"
                      />
                    ) : (
                      <video src={clip.url} controls className="h-full w-full object-contain" />
                    )}
                  </div>

                  <div className="p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-semibold text-foreground">{clip.title}</h3>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {clip.player} • {clip.game}
                        </p>
                      </div>
                      {isOwner ? (
                        <button
                          type="button"
                          aria-label="Delete clip"
                          onClick={() => void deleteClip({ data: { id: clip.id } }).then(setState)}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      ) : null}
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      {REACTIONS.map((r) => (
                        <button
                          key={r.key}
                          type="button"
                          onClick={() => void handleReact(clip.id, r.key)}
                          title={r.label}
                          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background/50 px-3 py-1 text-xs font-medium transition-colors hover:border-primary/50 hover:bg-primary/15"
                        >
                          <span>{r.emoji}</span>
                          <span>{clip.reactions[r.key] ?? 0}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </SpotlightCard>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

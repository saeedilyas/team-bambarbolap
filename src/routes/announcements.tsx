import { createFileRoute } from "@tanstack/react-router";
import { Megaphone, Plus, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Reveal, SpotlightCard } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  addAnnouncement,
  deleteAnnouncement,
  getHighlightsState,
  type HighlightsState,
} from "@/lib/highlights-store";
import { useOwnerSession } from "@/lib/owner-auth";

export const Route = createFileRoute("/announcements")({
  head: () => ({
    meta: [
      { title: "Announcements — Team Bambarbola" },
      { name: "description", content: "Team Bambarbola announcements and match-night updates." },
    ],
  }),
  component: AnnouncementsPage,
});

function AnnouncementsPage() {
  const isOwner = useOwnerSession();
  const [state, setState] = useState<HighlightsState>({
    announcementBar: { enabled: false, text: "" },
    announcements: [],
    clips: [],
  });
  const [annTitle, setAnnTitle] = useState("");
  const [annTag, setAnnTag] = useState("Match Night");
  const [annBody, setAnnBody] = useState("");
  const [postingAnn, setPostingAnn] = useState(false);

  useEffect(() => {
    void getHighlightsState().then(setState);
  }, []);

  async function handlePostAnnouncement(e: FormEvent) {
    e.preventDefault();
    if (!annTitle.trim() || !annBody.trim()) {
      toast.error("Enter both a title and message.");
      return;
    }
    setPostingAnn(true);
    const next = await addAnnouncement({
      data: { title: annTitle, body: annBody, tag: annTag },
    });
    setState(next);
    setAnnTitle("");
    setAnnBody("");
    setPostingAnn(false);
    toast.success("Announcement posted!");
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:py-16">
      <Reveal>
        <div className="flex items-center gap-2.5">
          <Megaphone className="size-7 text-primary-glow" aria-hidden="true" />
          <h1 className="text-4xl font-bold sm:text-5xl">Announcements</h1>
        </div>
        <p className="mt-3 max-w-xl text-muted-foreground">
          Crew updates, match nights, and tournament announcements from Team Bambarbola.
        </p>
      </Reveal>

      {isOwner ? (
        <form
          onSubmit={(e) => void handlePostAnnouncement(e)}
          className="mt-8 space-y-3 rounded-xl border border-border bg-card p-5"
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-primary-glow">
            Owner: Post Announcement
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            <Input
              placeholder="Announcement title"
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
              className="sm:col-span-2"
            />
            <Input
              placeholder="Tag (e.g. Match Night)"
              value={annTag}
              onChange={(e) => setAnnTag(e.target.value)}
            />
          </div>
          <Textarea
            rows={3}
            placeholder="Write announcement details…"
            value={annBody}
            onChange={(e) => setAnnBody(e.target.value)}
          />
          <Button type="submit" size="sm" disabled={postingAnn}>
            <Plus className="size-4" />
            {postingAnn ? "Posting…" : "Post Announcement"}
          </Button>
        </form>
      ) : null}

      {state.announcements.length === 0 ? (
        <p className="mt-8 rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          No announcements posted yet.
        </p>
      ) : (
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {state.announcements.map((a) => (
            <SpotlightCard key={a.id} className="p-5">
              <div className="flex items-start justify-between gap-2">
                <span className="rounded-full border border-primary/40 bg-primary/15 px-2.5 py-0.5 text-xs font-medium text-primary-glow">
                  {a.tag}
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">
                    {new Date(a.createdAt).toLocaleDateString()}
                  </span>
                  {isOwner ? (
                    <button
                      type="button"
                      aria-label="Delete announcement"
                      onClick={() => void deleteAnnouncement({ data: { id: a.id } }).then(setState)}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  ) : null}
                </div>
              </div>
              <h2 className="mt-3 text-lg font-semibold">{a.title}</h2>
              <p className="mt-1.5 whitespace-pre-wrap text-sm text-muted-foreground">{a.body}</p>
            </SpotlightCard>
          ))}
        </div>
      )}
    </div>
  );
}

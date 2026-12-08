import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { DiscordConnectDialog } from "@/components/discord-connect-dialog";
import { DiscordIcon, Reveal } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { applicationSchema } from "@/lib/application";
import { useDiscordProfile } from "@/lib/discord-profile";
import { DISCORD, mainGameOptions } from "@/lib/team-data";

const description = "Apply to join Team Bambarbola. Tell us who you are and what you play.";

export const Route = createFileRoute("/apply")({
  head: () => ({
    meta: [
      { title: "Apply to Join — Team Bambarbola" },
      { name: "description", content: description },
      { property: "og:title", content: "Apply to Join — Team Bambarbola" },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ApplyPage,
});

const emptyForm = {
  full_name: "",
  email: "",
  discord: "",
  age: "",
  country: "",
  main_game: "Counter-Strike 2",
  rank: "",
  hours_per_week: "",
  steam_profile: "",
  previous_teams: "",
  has_microphone: "",
  message: "",
};
type FieldName = keyof typeof emptyForm;

function ApplyPage() {
  const { profile } = useDiscordProfile();
  const [connectOpen, setConnectOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  // Auto-fill Discord & Steam from connected profile when fields are empty.
  useEffect(() => {
    if (!profile.connected) return;
    setForm((f) => ({
      ...f,
      discord: f.discord || profile.username,
      full_name: f.full_name || profile.displayName,
      steam_profile: f.steam_profile || profile.steamUrl || "",
    }));
  }, [profile.connected, profile.username, profile.displayName, profile.steamUrl]);

  function set(name: FieldName, value: string) {
    setForm((f) => ({ ...f, [name]: value }));
    // A field's error goes away as soon as the visitor changes that field.
    setErrors(({ [name]: _cleared, ...rest }) => rest);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const result = applicationSchema.safeParse(form);
    if (!result.success) {
      const next: Partial<Record<FieldName, string>> = {};
      for (const issue of result.error.issues) {
        const key = issue.path[0];
        if (typeof key === "string" && key in emptyForm && !next[key as FieldName]) {
          next[key as FieldName] = issue.message;
        }
      }
      setErrors(next);
      return;
    }
    setErrors({});
    setSending(true);
    const { error } = await supabase.from("team_applications").insert(result.data);
    setSending(false);
    if (error) {
      console.error(error);
      toast.error("We could not send your application. Please try again.");
      return;
    }
    setSent(true);
  }

  if (sent) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <CheckCircle2 className="mx-auto size-14 text-success" aria-hidden="true" />
        <h1 className="mt-6 text-3xl font-bold">Application sent</h1>
        <p className="mt-3 text-muted-foreground">
          Thanks, {form.full_name.trim()}. The team will read it and reach out on Discord.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button asChild>
            <a href={DISCORD.url} target="_blank" rel="noreferrer">
              Join {DISCORD.name} on Discord
            </a>
          </Button>
          <Button asChild variant="outline">
            <Link to="/">Back to home</Link>
          </Button>
        </div>
      </div>
    );
  }

  function field(name: FieldName, label: string, props: React.ComponentProps<typeof Input> = {}) {
    const error = errors[name];
    return (
      <div className="space-y-2">
        <Label htmlFor={name}>{label}</Label>
        <Input
          id={name}
          name={name}
          value={form[name]}
          onChange={(e) => set(name, e.target.value)}
          aria-invalid={error ? true : undefined}
          {...props}
        />
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      <Reveal>
        <h1 className="text-4xl font-bold sm:text-5xl">Apply to Join the Team</h1>
        <p className="mt-3 text-muted-foreground">
          Tell us about yourself. Every application is read by the team.
        </p>
      </Reveal>

      <Reveal delay={60} className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#5865F2]/35 bg-[#5865F2]/10 px-4 py-3 text-sm">
          <div className="flex items-center gap-2.5">
            <DiscordIcon className="size-4 text-[#7983F5]" />
            {profile.connected ? (
              <span>
                Discord linked as <strong>@{profile.username}</strong> — auto-filled below.
              </span>
            ) : (
              <span className="text-muted-foreground">
                Connect your Discord account to auto-fill your handle.
              </span>
            )}
          </div>
          {!profile.connected ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setConnectOpen(true)}
              className="border-[#5865F2]/40 bg-[#5865F2]/15 text-xs"
            >
              Connect Discord
            </Button>
          ) : null}
        </div>
      </Reveal>

      <Reveal delay={120}>
        <form
          onSubmit={(e) => void handleSubmit(e)}
          noValidate
          className="mt-6 space-y-6 rounded-xl border border-border bg-card/85 p-6 backdrop-blur-md sm:p-8"
        >
          <div className="grid gap-6 sm:grid-cols-2">
            {field("full_name", "Name or nickname", { autoComplete: "name" })}
            {field("email", "Email", { type: "email", autoComplete: "email" })}
            {field("discord", "Discord username")}
            {field("country", "Country", { autoComplete: "country-name" })}
            {field("age", "Age", { type: "number", inputMode: "numeric", min: 13 })}
            {field("hours_per_week", "Hours you play per week", {
              type: "number",
              inputMode: "numeric",
              min: 1,
            })}
            <div className="space-y-2">
              <Label htmlFor="main_game">Main game</Label>
              <select
                id="main_game"
                name="main_game"
                value={form.main_game}
                onChange={(e) => set("main_game", e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm outline-hidden focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {mainGameOptions.map((g) => (
                  <option key={g} value={g} className="bg-popover">
                    {g}
                  </option>
                ))}
              </select>
            </div>
            {field("rank", "Rank or level (optional)")}
            {field("steam_profile", "Steam profile link (optional)", {
              type: "url",
              placeholder: "https://steamcommunity.com/id/…",
            })}
            {field("previous_teams", "Previous teams (optional)")}
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium leading-none">Do you have a microphone?</legend>
              <div className="flex h-9 items-center gap-6 text-sm">
                {(["yes", "no"] as const).map((v) => (
                  <label key={v} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="has_microphone"
                      value={v}
                      checked={form.has_microphone === v}
                      onChange={() => set("has_microphone", v)}
                      className="size-4 accent-primary"
                    />
                    {v === "yes" ? "Yes" : "No"}
                  </label>
                ))}
              </div>
              {errors.has_microphone ? (
                <p className="text-sm text-destructive">{errors.has_microphone}</p>
              ) : null}
            </fieldset>
          </div>
          <div className="space-y-2">
            <Label htmlFor="message">Why do you want to join?</Label>
            <Textarea
              id="message"
              name="message"
              rows={5}
              value={form.message}
              onChange={(e) => set("message", e.target.value)}
              aria-invalid={errors.message ? true : undefined}
            />
            {errors.message ? <p className="text-sm text-destructive">{errors.message}</p> : null}
          </div>
          <Button type="submit" size="lg" disabled={sending} className="btn-shimmer w-full shadow-glow sm:w-auto">
            {sending ? "Sending…" : "Send application"}
          </Button>
        </form>
      </Reveal>

      <DiscordConnectDialog open={connectOpen} onOpenChange={setConnectOpen} />
    </div>
  );
}

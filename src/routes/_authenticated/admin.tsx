import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  RefreshCw,
  Settings,
  ShieldAlert,
  Trash2,
  Users,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { DiscordIcon } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import type { ApplicationStatus } from "@/lib/application";
import { fetchDiscordUserById, type DiscordUserSummary } from "@/lib/discord";
import {
  getMemberDiscordCache,
  getMemberQuote,
  getMemberSteamCache,
  saveMemberDiscordCache,
  saveMemberQuote,
  useDiscordProfile,
  useGlobalMemberProfilesSync,
} from "@/lib/discord-profile";
import { isOwnerSessionActive } from "@/lib/owner-auth";
import { getHighlightsState, updateAnnouncementBar } from "@/lib/highlights-store";
import {
  notifySiteConfigUpdated,
  saveSiteConfig,
  useSiteConfig,
} from "@/lib/site-config-store";
import { fetchSteamActivity, type SteamProfileSummary } from "@/lib/steam";
import { members, toMemberSlug } from "@/lib/team-data";

const applicationsQuery = queryOptions({
  queryKey: ["admin", "applications"],
  queryFn: async () => {
    const ownerMaster = isOwnerSessionActive();
    const { data: auth } = await supabase.auth.getUser();
    const user = auth.user;

    if (!ownerMaster && !user) {
      return { isOwner: false, email: "", applications: [] };
    }

    if (!ownerMaster && user) {
      const { data: isOwner, error: roleError } = await supabase.rpc("has_role", {
        _user_id: user.id,
        _role: "admin",
      });
      if (roleError) throw roleError;
      if (!isOwner) return { isOwner: false, email: user.email ?? "", applications: [] };
    }

    const { data, error } = await supabase
      .from("team_applications")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) {
      // If Supabase RLS blocks anon when using local Owner Master before new Supabase is wired, return empty list gracefully.
      return { isOwner: true, email: ownerMaster ? "bambarbola123" : (user?.email ?? ""), applications: [] };
    }
    return {
      isOwner: true,
      email: ownerMaster ? "bambarbola123" : (user?.email ?? ""),
      applications: data,
    };
  },
});

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Owner Settings — Team Bambarbola" },
      { name: "description", content: "Owner area: review applications, manage crew links, and review settings." },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(applicationsQuery),
  component: AdminPage,
  errorComponent: AdminError,
  notFoundComponent: () => <p className="p-16 text-center text-muted-foreground">Not found.</p>,
});

function AdminError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  console.error(error);
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="text-2xl font-semibold">Owner Settings could not be loaded</h1>
      <Button
        className="mt-6"
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        Try again
      </Button>
    </div>
  );
}

const filters: Array<{ value: "all" | ApplicationStatus; label: string }> = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "accepted", label: "Accepted" },
  { value: "rejected", label: "Rejected" },
];

const statusStyle: Record<string, string> = {
  pending: "border-primary/40 bg-primary/15 text-primary-glow",
  accepted: "border-success/40 bg-success/15 text-success",
  rejected: "border-destructive/40 bg-destructive/15 text-destructive",
};

function AdminPage() {
  useGlobalMemberProfilesSync();
  const { config, crewMembers } = useSiteConfig();
  const { data } = useSuspenseQuery(applicationsQuery);
  const { syncDiscordById, syncSteamProfile } = useDiscordProfile();
  const queryClient = useQueryClient();

  const [section, setSection] = useState<"applications" | "crew" | "settings">("applications");
  const [filter, setFilter] = useState<"all" | ApplicationStatus>("all");
  const [steamResults, setSteamResults] = useState<Record<string, SteamProfileSummary>>({});
  const [discordResults, setDiscordResults] = useState<Record<string, DiscordUserSummary>>({});
  const [checkingId, setCheckingId] = useState<string | null>(null);

  // Crew Profile Editor state (Owner only)
  const [selectedSlug, setSelectedSlug] = useState(members[0]?.slug ?? "swaka");
  const [crewRenameInput, setCrewRenameInput] = useState("");
  const [crewSteamInput, setCrewSteamInput] = useState("");
  const [crewDiscordInput, setCrewDiscordInput] = useState("");
  const [crewQuoteInput, setCrewQuoteInput] = useState("");
  const [newPlayerName, setNewPlayerName] = useState("");
  const [savingCrew, setSavingCrew] = useState(false);

  // Announcement Bar & Team Settings Editor state
  const [barEnabled, setBarEnabled] = useState(true);
  const [barText, setBarText] = useState("");
  const [savingBar, setSavingBar] = useState(false);
  const [teamNameInput, setTeamNameInput] = useState(config.teamName);
  const [teamWordInput, setTeamWordInput] = useState(config.teamWord);
  const [discordNameInput, setDiscordNameInput] = useState(config.discordName);
  const [discordUrlInput, setDiscordUrlInput] = useState(config.discordUrl);
  const [savingTeam, setSavingTeam] = useState(false);

  const refresh = () => queryClient.invalidateQueries({ queryKey: applicationsQuery.queryKey });

  const setStatus = useMutation({
    mutationFn: async (input: { id: string; status: ApplicationStatus }) => {
      const { error } = await supabase
        .from("team_applications")
        .update({ status: input.status })
        .eq("id", input.id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: () => toast.error("Could not update the application."),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("team_applications").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: () => toast.error("Could not delete the application."),
  });

  function loadMemberIntoEditor(slug: string) {
    setSelectedSlug(slug);
    const found = crewMembers.find((m) => m.slug === slug);
    const sc = getMemberSteamCache(slug);
    const dc = getMemberDiscordCache(slug);
    const q = getMemberQuote(slug);
    setCrewRenameInput(found?.name ?? "");
    setCrewSteamInput(sc?.profileUrl ?? "");
    setCrewDiscordInput(dc?.discordId ?? dc?.username ?? "");
    setCrewQuoteInput(q);
  }

  async function handleSaveCrewMember(e: FormEvent) {
    e.preventDefault();
    setSavingCrew(true);

    if (crewRenameInput.trim()) {
      await saveSiteConfig({
        data: {
          renamedMembers: {
            ...config.renamedMembers,
            [selectedSlug]: crewRenameInput.trim(),
          },
        },
      });
      notifySiteConfigUpdated();
    }

    if (crewDiscordInput.trim()) {
      const raw = crewDiscordInput.trim();
      if (/^\d{17,20}$/.test(raw)) {
        const res = await syncDiscordById(raw, selectedSlug);
        if (!res.ok) {
          toast.error(`Discord error: ${res.error}`);
        } else {
          toast.success(`Synced Discord @${res.user.username}`);
        }
      } else {
        const clean = raw.replace(/^@+/, "");
        saveMemberDiscordCache(selectedSlug, {
          username: clean,
          displayName: members.find((m) => m.slug === selectedSlug)?.name ?? clean,
          syncedAt: new Date().toISOString(),
        });
        toast.success(`Saved Discord @${clean}`);
      }
    }

    if (crewSteamInput.trim()) {
      const res = await syncSteamProfile(crewSteamInput.trim(), selectedSlug);
      if (!res.ok) {
        toast.error(`Steam error: ${res.error}`);
      } else {
        toast.success(`Synced Steam (${res.profile.personaName}) — ${res.profile.hoursPlayed2Wk}h / 2w`);
      }
    }

    saveMemberQuote(selectedSlug, crewQuoteInput);
    setSavingCrew(false);
    toast.success("Crew profile updated & live!");
  }

  async function handleCheckSteam(appId: string, steamUrl: string) {
    setCheckingId(`steam:${appId}`);
    const res = await fetchSteamActivity({ data: { steamInput: steamUrl } });
    setCheckingId(null);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setSteamResults((prev) => ({ ...prev, [appId]: res.profile }));
    toast.success(`Fetched Steam profile for ${res.profile.personaName}`);
  }

  async function handleCheckDiscord(appId: string, discordValue: string) {
    setCheckingId(`discord:${appId}`);
    const res = await fetchDiscordUserById({ data: { userId: discordValue.trim() } });
    setCheckingId(null);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setDiscordResults((prev) => ({ ...prev, [appId]: res.user }));
    toast.success(`Found Discord user @${res.user.username}`);
  }

  if (!data.isOwner) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <ShieldAlert className="mx-auto size-12 text-destructive" aria-hidden="true" />
        <h1 className="mt-6 text-2xl font-semibold">Owner access only</h1>
        <p className="mt-3 text-muted-foreground">
          {data.email} is signed in, but only the team owner can access Owner Settings.
        </p>
      </div>
    );
  }

  const count = (status: ApplicationStatus) =>
    data.applications.filter((a) => a.status === status).length;
  const shown =
    filter === "all" ? data.applications : data.applications.filter((a) => a.status === filter);

  return (
    <div className="mx-auto max-w-5xl px-4 py-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-bold">Owner Settings</h1>
          <p className="mt-2 text-muted-foreground">
            Signed in as <strong>{data.email}</strong>
          </p>
        </div>

        <div className="flex flex-wrap gap-2 rounded-lg border border-border bg-card p-1">
          <button
            type="button"
            onClick={() => setSection("applications")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              section === "applications"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Applications ({data.applications.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setSection("crew");
              loadMemberIntoEditor(selectedSlug);
            }}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              section === "crew"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Users className="size-3.5" aria-hidden="true" />
            Crew Profiles
          </button>
          <button
            type="button"
            onClick={() => {
              setSection("settings");
              setTeamNameInput(config.teamName);
              setTeamWordInput(config.teamWord);
              setDiscordNameInput(config.discordName);
              setDiscordUrlInput(config.discordUrl);
              void getHighlightsState().then((s) => {
                setBarEnabled(s.announcementBar.enabled);
                setBarText(s.announcementBar.text);
              });
            }}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              section === "settings"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Settings className="size-3.5" aria-hidden="true" />
            Review Settings
          </button>
        </div>
      </div>

      {section === "applications" ? (
        <>
          <p className="mt-6 text-sm text-muted-foreground">
            {data.applications.length} in total · {count("pending")} pending · {count("accepted")}{" "}
            accepted · {count("rejected")} rejected
          </p>
          <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Filter by status">
            {filters.map((f) => (
              <Button
                key={f.value}
                size="sm"
                variant={filter === f.value ? "default" : "outline"}
                aria-pressed={filter === f.value}
                onClick={() => setFilter(f.value)}
              >
                {f.label}
              </Button>
            ))}
          </div>

          {shown.length === 0 ? (
            <p className="mt-10 rounded-xl border border-dashed border-border p-10 text-center text-muted-foreground">
              No applications here yet.
            </p>
          ) : (
            <ul className="mt-8 space-y-4">
              {shown.map((a) => {
                const steamInfo = steamResults[a.id];
                const discordInfo = discordResults[a.id];
                const isDiscordId = /^\d{17,20}$/.test(a.discord.trim());

                return (
                  <li key={a.id} className="rounded-xl border border-border bg-card p-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="truncate text-xl font-semibold">{a.full_name}</h2>
                        <p className="text-sm text-muted-foreground">
                          Sent {new Date(a.created_at).toLocaleString()}
                        </p>
                      </div>
                      <span
                        className={`rounded-full border px-2.5 py-1 text-xs font-medium capitalize ${statusStyle[a.status] ?? ""}`}
                      >
                        {a.status}
                      </span>
                    </div>
                    <dl className="mt-5 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
                      {(
                        [
                          ["Email", a.email],
                          ["Discord", a.discord],
                          ["Age", String(a.age)],
                          ["Country", a.country],
                          ["Main game", a.main_game],
                          ["Rank", a.rank || "—"],
                          ["Hours per week", String(a.hours_per_week)],
                          ["Microphone", a.has_microphone ? "Yes" : "No"],
                          ["Previous teams", a.previous_teams || "—"],
                        ] as const
                      ).map(([label, value]) => (
                        <div key={label} className="min-w-0">
                          <dt className="text-xs text-muted-foreground">{label}</dt>
                          <dd className="truncate">{value}</dd>
                        </div>
                      ))}
                      <div className="min-w-0">
                        <dt className="text-xs text-muted-foreground">Steam profile</dt>
                        <dd className="truncate">
                          {a.steam_profile ? (
                            <a
                              href={a.steam_profile}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-primary-glow hover:underline"
                            >
                              <span className="truncate">{a.steam_profile}</span>
                              <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
                            </a>
                          ) : (
                            "—"
                          )}
                        </dd>
                      </div>
                    </dl>

                    {a.steam_profile || isDiscordId ? (
                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        {a.steam_profile ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={checkingId === `steam:${a.id}`}
                            onClick={() => void handleCheckSteam(a.id, a.steam_profile!)}
                          >
                            <RefreshCw
                              className={`size-3.5 ${checkingId === `steam:${a.id}` ? "animate-spin" : ""}`}
                            />
                            {steamInfo ? "Refresh Steam Hours" : "Check Steam Hours"}
                          </Button>
                        ) : null}
                        {isDiscordId ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={checkingId === `discord:${a.id}`}
                            onClick={() => void handleCheckDiscord(a.id, a.discord)}
                          >
                            <DiscordIcon className="size-3.5 text-[#7983F5]" />
                            Lookup Discord ID
                          </Button>
                        ) : null}
                      </div>
                    ) : null}

                    {discordInfo ? (
                      <div className="mt-3 flex items-center gap-3 rounded-lg border border-[#5865F2]/35 bg-[#5865F2]/10 p-3 text-xs">
                        <img
                          src={discordInfo.avatarUrl}
                          alt=""
                          className="size-8 rounded-full object-cover"
                        />
                        <div>
                          <p className="font-semibold text-foreground">
                            {discordInfo.globalName} (@{discordInfo.username})
                          </p>
                          <p className="text-muted-foreground">Discord ID: {discordInfo.id}</p>
                        </div>
                      </div>
                    ) : null}

                    {steamInfo ? (
                      <div className="mt-3 rounded-lg border border-primary/30 bg-primary/10 p-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            {steamInfo.avatarUrl ? (
                              <img
                                src={steamInfo.avatarUrl}
                                alt=""
                                className="size-7 rounded-md object-cover"
                              />
                            ) : null}
                            <span className="font-semibold text-foreground">
                              Steam: {steamInfo.personaName} ({steamInfo.stateMessage})
                            </span>
                          </div>
                          <span className="inline-flex items-center gap-1 text-primary-glow">
                            <Clock className="size-3" aria-hidden="true" />
                            {steamInfo.hoursPlayed2Wk} hrs / 2 weeks
                          </span>
                        </div>
                        {steamInfo.recentGames.length > 0 ? (
                          <ul className="mt-2 flex flex-wrap gap-2">
                            {steamInfo.recentGames.map((g) => (
                              <li
                                key={g.game}
                                className="rounded border border-border bg-background/60 px-2 py-1"
                              >
                                <strong>{g.game}</strong>: {g.recentHours}h (2w) · {g.totalHours}h total
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="mt-1.5 text-muted-foreground">
                            Game details privacy: {steamInfo.privacyState}
                          </p>
                        )}
                      </div>
                    ) : null}

                    <p className="mt-5 whitespace-pre-wrap rounded-lg bg-muted p-4 text-sm">{a.message}</p>
                    <div className="mt-5 flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        disabled={a.status === "accepted" || setStatus.isPending}
                        onClick={() => setStatus.mutate({ id: a.id, status: "accepted" })}
                      >
                        Accept
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={a.status === "rejected" || setStatus.isPending}
                        onClick={() => setStatus.mutate({ id: a.id, status: "rejected" })}
                      >
                        Reject
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={a.status === "pending" || setStatus.isPending}
                        onClick={() => setStatus.mutate({ id: a.id, status: "pending" })}
                      >
                        Mark pending
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="ml-auto text-destructive hover:text-destructive"
                        disabled={remove.isPending}
                        onClick={() => {
                          if (window.confirm(`Delete the application from ${a.full_name}?`)) {
                            remove.mutate(a.id);
                          }
                        }}
                      >
                        <Trash2 aria-hidden="true" />
                        Delete
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      ) : null}

      {section === "crew" ? (
        <section className="mt-8 rounded-2xl border border-border bg-card p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl font-semibold">Manage Crew Steam, Discord &amp; Quotes</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Only the owner can edit any member&apos;s Steam link, Discord User ID, or quote.
                Changes apply immediately to their profile.
              </p>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link to="/members/$slug" params={{ slug: selectedSlug }}>
                View profile
              </Link>
            </Button>
          </div>

          <form onSubmit={(e) => void handleSaveCrewMember(e)} className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="owner-member-select">Select crew member</Label>
              <select
                id="owner-member-select"
                value={selectedSlug}
                onChange={(e) => loadMemberIntoEditor(e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm outline-hidden focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {crewMembers.map((m) => (
                  <option key={m.slug} value={m.slug} className="bg-popover">
                    {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="owner-rename">Player Display Name</Label>
              <Input
                id="owner-rename"
                placeholder="Player name"
                value={crewRenameInput}
                onChange={(e) => setCrewRenameInput(e.target.value)}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="owner-steam">Steam Profile URL / Steam64 ID / Vanity</Label>
                <Input
                  id="owner-steam"
                  placeholder="https://steamcommunity.com/id/..."
                  value={crewSteamInput}
                  onChange={(e) => setCrewSteamInput(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="owner-discord">Discord User ID (17–20 digits) or @username</Label>
                <Input
                  id="owner-discord"
                  placeholder="80351110224678912 or @handle"
                  value={crewDiscordInput}
                  onChange={(e) => setCrewDiscordInput(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="owner-quote">Member Quote (shown on Members list)</Label>
              <Input
                id="owner-quote"
                maxLength={120}
                placeholder="e.g. Rush B, no stop"
                value={crewQuoteInput}
                onChange={(e) => setCrewQuoteInput(e.target.value)}
              />
            </div>

            <Button type="submit" disabled={savingCrew} className="shadow-glow">
              <RefreshCw className={`size-4 ${savingCrew ? "animate-spin" : ""}`} />
              {savingCrew ? "Syncing & Saving…" : "Save & Sync to Profile"}
            </Button>
          </form>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const clean = newPlayerName.trim();
              if (!clean) return;
              const slug = toMemberSlug(clean);
              if (crewMembers.some((m) => m.slug === slug)) {
                toast.error("A player with that name already exists.");
                return;
              }
              void saveSiteConfig({
                data: {
                  addedMembers: [...config.addedMembers, { name: clean, slug }],
                },
              }).then(() => {
                notifySiteConfigUpdated();
                setNewPlayerName("");
                toast.success(`Added ${clean} to the crew roster!`);
              });
            }}
            className="mt-8 border-t border-border pt-6"
          >
            <Label htmlFor="add-player-name">Add New Player to Roster</Label>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <Input
                id="add-player-name"
                placeholder="New player name"
                value={newPlayerName}
                onChange={(e) => setNewPlayerName(e.target.value)}
                className="flex-1"
              />
              <Button type="submit" variant="outline">
                Add Player
              </Button>
            </div>
          </form>
        </section>
      ) : null}

      {section === "settings" ? (
        <section className="mt-8 space-y-6 rounded-2xl border border-border bg-card p-6 sm:p-8">
          <div>
            <h2 className="text-2xl font-semibold">Announcement Bar &amp; Site Settings</h2>
            <p className="text-sm text-muted-foreground">
              Update the top announcement bar and review {config.teamName} settings.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSavingBar(true);
              void updateAnnouncementBar({ data: { enabled: barEnabled, text: barText } }).then(() => {
                setSavingBar(false);
                window.dispatchEvent(new CustomEvent("bambarbola:highlights-updated"));
                toast.success("Announcement bar updated!");
              });
            }}
            className="space-y-3 rounded-xl border border-border bg-background/50 p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="bar-text">Top Announcement Bar Text</Label>
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={barEnabled}
                  onChange={(e) => setBarEnabled(e.target.checked)}
                  className="size-4 accent-primary"
                />
                Enabled
              </label>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                id="bar-text"
                value={barText}
                onChange={(e) => setBarText(e.target.value)}
                placeholder="Enter announcement bar text…"
                className="flex-1"
              />
              <Button type="submit" size="sm" disabled={savingBar}>
                {savingBar ? "Saving…" : "Save Bar"}
              </Button>
            </div>
          </form>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSavingTeam(true);
              void saveSiteConfig({
                data: {
                  teamName: teamNameInput.trim() || config.teamName,
                  teamWord: teamWordInput.trim() || config.teamWord,
                  discordName: discordNameInput.trim() || config.discordName,
                  discordUrl: discordUrlInput.trim() || config.discordUrl,
                },
              }).then(() => {
                setSavingTeam(false);
                notifySiteConfigUpdated();
                toast.success("Team & Discord settings updated!");
              });
            }}
            className="space-y-4 rounded-xl border border-border bg-background/50 p-4"
          >
            <p className="text-sm font-semibold">Team &amp; Discord Branding</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="cfg-team-name">Team Name</Label>
                <Input
                  id="cfg-team-name"
                  value={teamNameInput}
                  onChange={(e) => setTeamNameInput(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cfg-team-word">Hero Wordmark</Label>
                <Input
                  id="cfg-team-word"
                  value={teamWordInput}
                  onChange={(e) => setTeamWordInput(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cfg-discord-name">Discord Server Name</Label>
                <Input
                  id="cfg-discord-name"
                  value={discordNameInput}
                  onChange={(e) => setDiscordNameInput(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cfg-discord-url">Discord Invite URL</Label>
                <Input
                  id="cfg-discord-url"
                  value={discordUrlInput}
                  onChange={(e) => setDiscordUrlInput(e.target.value)}
                />
              </div>
            </div>
            <Button type="submit" size="sm" disabled={savingTeam}>
              {savingTeam ? "Saving…" : "Save Team Settings"}
            </Button>
          </form>

          <dl className="mt-4 grid gap-4 sm:grid-cols-2">
            {[
              ["Team Name", config.teamName],
              ["Discord Server", `${config.discordName} (${config.discordUrl})`],
              ["Roster Size", `${crewMembers.length} members`],
              ["Steam Auto-Refresh", "Every 10 minutes"],
              ["Owner Master Account", "bambarbola123 (Active)"],
              ["Deployment Target", "Vercel (Nitro preset)"],
              [
                "Supabase URL",
                import.meta.env["VITE_SUPABASE_URL"] ? "Configured" : "Missing",
              ],
              ["Public Profile Edits", "Locked (Owner only)"],
            ].map(([label, val]) => (
              <div key={label} className="rounded-xl border border-border bg-background/50 p-4">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="mt-1 flex items-center gap-1.5 text-sm font-medium text-foreground">
                  <CheckCircle2 className="size-3.5 text-emerald-400" aria-hidden="true" />
                  <span className="truncate">{val}</span>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}
    </div>
  );
}

import { Check, Link2, Sparkles } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { DiscordIcon } from "@/components/motion";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useDiscordProfile } from "@/lib/discord-profile";
import { members } from "@/lib/team-data";

export function DiscordConnectDialog({
  open,
  onOpenChange,
  onConnected,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConnected?: () => void;
}) {
  const { profile, linkManualDiscord, syncDiscordById, syncSteamProfile, startDiscordOAuth } =
    useDiscordProfile();
  const [discordIdInput, setDiscordIdInput] = useState(profile.discordId || "");
  const [username, setUsername] = useState(profile.username || "");
  const [displayName, setDisplayName] = useState(profile.displayName || "");
  const [linkedMemberSlug, setLinkedMemberSlug] = useState(profile.linkedMemberSlug || "");
  const [steamInput, setSteamInput] = useState(profile.steamUrl || "");
  const [oauthBusy, setOauthBusy] = useState(false);
  const [oauthNotice, setOauthNotice] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleOAuth() {
    setOauthBusy(true);
    setOauthNotice("");
    const res = await startDiscordOAuth();
    setOauthBusy(false);
    if ("error" in res && res.error) {
      setOauthNotice(res.error);
      toast.info("Discord OAuth is not enabled on this backend yet — use User ID or Handle below.");
    }
  }

  async function handleManualSubmit(e: FormEvent) {
    e.preventDefault();
    const cleanId = discordIdInput.trim();
    const cleanHandle = username.trim().replace(/^@+/, "");

    if (!cleanId && cleanHandle.length < 2) {
      toast.error("Enter a Discord User ID (17–20 digits) or a Discord username.");
      return;
    }

    setSaving(true);
    let resolvedHandle = cleanHandle;

    if (cleanId) {
      const idRes = await syncDiscordById(cleanId, linkedMemberSlug || undefined);
      if (!idRes.ok) {
        setSaving(false);
        toast.error(idRes.error);
        return;
      }
      resolvedHandle = idRes.user.username;
      await linkManualDiscord({
        username: idRes.user.username,
        displayName: displayName.trim() || idRes.user.globalName,
        discordId: idRes.user.id,
        avatarUrl: idRes.user.avatarUrl,
        linkedMemberSlug: linkedMemberSlug || undefined,
      });
    } else {
      await linkManualDiscord({
        username: cleanHandle,
        displayName: displayName.trim() || undefined,
        linkedMemberSlug: linkedMemberSlug || undefined,
      });
    }

    if (steamInput.trim()) {
      const steamRes = await syncSteamProfile(steamInput.trim(), linkedMemberSlug || undefined);
      if (!steamRes.ok) {
        toast.warning(`Discord linked as @${resolvedHandle}, but Steam sync failed: ${steamRes.error}`);
      } else if (steamRes.profile.privacyState !== "public") {
        toast.warning(
          `Discord linked & Steam found (${steamRes.profile.personaName}), but Steam Game Details are ${steamRes.profile.privacyState}.`,
        );
      } else {
        toast.success(
          `Discord linked as @${resolvedHandle} & synced ${steamRes.profile.recentGames.length} Steam games!`,
        );
      }
    } else {
      toast.success(`Discord linked as @${resolvedHandle}`);
    }

    setSaving(false);
    onOpenChange(false);
    onConnected?.();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-border bg-card/95 backdrop-blur-xl sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-lg bg-[#5865F2]/20 text-[#7983F5] ring-1 ring-[#5865F2]/40">
              <DiscordIcon className="size-5" />
            </span>
            <div>
              <DialogTitle>Connect your Discord & Steam</DialogTitle>
              <DialogDescription>
                Sync via Discord User ID or handle, and optionally sync live Steam hours.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          <div className="rounded-xl border border-[#5865F2]/30 bg-[#5865F2]/10 p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-foreground">Discord OAuth</p>
                <p className="text-xs text-muted-foreground">
                  Sign in directly with your Discord account
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                disabled={oauthBusy}
                onClick={() => void handleOAuth()}
                className="bg-[#5865F2] text-white hover:bg-[#4752C4]"
              >
                <DiscordIcon />
                {oauthBusy ? "Checking…" : "Authorize"}
              </Button>
            </div>
            {oauthNotice ? (
              <p className="mt-2.5 text-xs leading-relaxed text-amber-300/90">{oauthNotice}</p>
            ) : null}
          </div>

          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            or sync with User ID / handle
            <span className="h-px flex-1 bg-border" />
          </div>

          <form onSubmit={(e) => void handleManualSubmit(e)} className="space-y-3.5">
            <div className="space-y-1.5">
              <Label htmlFor="discord-userid">Discord User ID (optional — fetches avatar & tag)</Label>
              <Input
                id="discord-userid"
                placeholder="e.g. 80351110224678912"
                value={discordIdInput}
                onChange={(e) => setDiscordIdInput(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="discord-username">Discord username (if not using User ID)</Label>
              <Input
                id="discord-username"
                placeholder="e.g. swaka"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="discord-display">Display name (optional)</Label>
              <Input
                id="discord-display"
                placeholder="How you appear on Team Bambarbola"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="crew-roster-link">Link to crew roster profile (optional)</Label>
              <select
                id="crew-roster-link"
                value={linkedMemberSlug}
                onChange={(e) => {
                  const slug = e.target.value;
                  setLinkedMemberSlug(slug);
                  const found = members.find((m) => m.slug === slug);
                  if (found && !displayName) setDisplayName(found.name);
                }}
                className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm outline-hidden focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <option value="" className="bg-popover">
                  Custom / New visitor profile
                </option>
                {members.map((m) => (
                  <option key={m.slug} value={m.slug} className="bg-popover">
                    {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="steam-sync-input">Steam URL or ID (optional — auto-syncs every 10m)</Label>
              <Input
                id="steam-sync-input"
                placeholder="https://steamcommunity.com/id/yourname"
                value={steamInput}
                onChange={(e) => setSteamInput(e.target.value)}
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving} className="btn-shimmer shadow-glow">
                {profile.connected ? <Check className="size-4" /> : <Link2 className="size-4" />}
                {saving ? "Syncing…" : profile.connected ? "Update link" : "Link Account"}
                <Sparkles className="size-3.5 opacity-80" />
              </Button>
            </div>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}

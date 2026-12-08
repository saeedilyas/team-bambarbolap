import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { CrownLogo } from "@/components/crown-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import {
  isOwnerSessionActive,
  setOwnerSessionActive,
  verifyOwnerMasterLogin,
} from "@/lib/owner-auth";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — Team Bambarbola" },
      { name: "description", content: "Sign in to Team Bambarbola." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

function GoogleLogo() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" className="size-[18px]">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

const providerClass =
  "h-10 w-full gap-2.5 border border-[#8E918F] bg-[#131314] px-3 text-sm font-medium text-[#E3E3E3] hover:bg-[#1f1f20] hover:text-[#E3E3E3]";

function AuthPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<"gmail" | "owner">("gmail");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [ownerUser, setOwnerUser] = useState("");
  const [ownerPass, setOwnerPass] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (isOwnerSessionActive()) {
      void navigate({ to: "/admin", replace: true });
      return;
    }
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/admin", replace: true });
    });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session) void navigate({ to: "/admin", replace: true });
    });
    return () => data.subscription.unsubscribe();
  }, [navigate]);

  async function handleGoogleSignIn() {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth` },
    });
    if (error) {
      toast.error(error.message || "Google sign in did not work. Please try again.");
    }
  }

  async function handleEmailSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${window.location.origin}/auth` },
      });
      setBusy(false);
      if (error) {
        toast.error(error.message);
        return;
      }
      if (!data.session) setNotice("Check your Gmail and click the link to confirm your account.");
      return;
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) toast.error(error.message);
  }

  async function handleOwnerSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const res = await verifyOwnerMasterLogin({
      data: { username: ownerUser, password: ownerPass },
    });
    setBusy(false);
    if (!res.ok) {
      toast.error("Invalid owner username or password.");
      return;
    }
    setOwnerSessionActive(true);
    toast.success("Signed in as Team Owner");
    void navigate({ to: "/admin", replace: true });
  }

  return (
    <div className="mx-auto max-w-sm px-4 py-20">
      <div className="text-center">
        <CrownLogo alt="" className="mx-auto size-12 drop-shadow-[0_0_16px_var(--primary)]" />
        <h1 className="mt-4 text-3xl font-bold">Sign in</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Sign in with Gmail or use the Owner Master account.
        </p>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-2 rounded-lg border border-border bg-card p-1">
        <button
          type="button"
          onClick={() => setTab("gmail")}
          className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
            tab === "gmail" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Gmail / Email
        </button>
        <button
          type="button"
          onClick={() => setTab("owner")}
          className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
            tab === "owner" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <ShieldCheck className="size-3.5" aria-hidden="true" />
          Owner Master
        </button>
      </div>

      {tab === "gmail" ? (
        <>
          <div className="mt-6">
            <Button type="button" className={providerClass} onClick={() => void handleGoogleSignIn()}>
              <GoogleLogo />
              Continue with Gmail (Google)
            </Button>
          </div>
          <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            or
            <span className="h-px flex-1 bg-border" />
          </div>
          <form onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Gmail / Email</Label>
              <Input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                required
                minLength={6}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            {notice ? <p className="text-sm text-success">{notice}</p> : null}
            <Button type="submit" className="w-full" disabled={busy}>
              {mode === "signup" ? "Create account" : "Sign in"}
            </Button>
          </form>
          <button
            type="button"
            className="mt-4 w-full text-center text-sm text-muted-foreground hover:text-foreground"
            onClick={() => setMode(mode === "signup" ? "signin" : "signup")}
          >
            {mode === "signup" ? "Already have an account? Sign in" : "First time here? Create an account"}
          </button>
        </>
      ) : (
        <form onSubmit={(e) => void handleOwnerSubmit(e)} className="mt-6 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="owner-user">Master Username</Label>
            <Input
              id="owner-user"
              required
              autoComplete="username"
              value={ownerUser}
              onChange={(e) => setOwnerUser(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="owner-pass">Master Password</Label>
            <Input
              id="owner-pass"
              type="password"
              required
              autoComplete="current-password"
              value={ownerPass}
              onChange={(e) => setOwnerPass(e.target.value)}
            />
          </div>
          <Button type="submit" className="w-full shadow-glow" disabled={busy}>
            {busy ? "Verifying…" : "Sign in as Owner"}
          </Button>
        </form>
      )}
    </div>
  );
}

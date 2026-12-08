import { createServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";

const OWNER_SESSION_KEY = "bambarbola.owner.session.v1";
const OWNER_EVENT = "bambarbola:owner-session-updated";

export const verifyOwnerMasterLogin = createServerFn({ method: "POST" })
  .inputValidator((data: { username: string; password: string }) => data)
  .handler(async ({ data }): Promise<{ ok: boolean }> => {
    const validUser = data.username.trim() === "bambarbola123";
    const validPass = data.password === "teambambarbola";
    return { ok: validUser && validPass };
  });

export function isOwnerSessionActive(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(OWNER_SESSION_KEY) === "1";
  } catch {
    return false;
  }
}

export function setOwnerSessionActive(active: boolean) {
  if (typeof window === "undefined") return;
  try {
    if (active) {
      window.localStorage.setItem(OWNER_SESSION_KEY, "1");
    } else {
      window.localStorage.removeItem(OWNER_SESSION_KEY);
    }
    window.dispatchEvent(new CustomEvent(OWNER_EVENT, { detail: active }));
  } catch {
    // Ignore storage errors.
  }
}

export function useOwnerSession(): boolean {
  const [active, setActive] = useState(false);

  useEffect(() => {
    setActive(isOwnerSessionActive());
    const onUpdate = () => setActive(isOwnerSessionActive());
    window.addEventListener(OWNER_EVENT, onUpdate);
    return () => window.removeEventListener(OWNER_EVENT, onUpdate);
  }, []);

  return active;
}

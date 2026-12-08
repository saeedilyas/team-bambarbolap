import { createServerFn } from "@tanstack/react-start";

export type ChatMessage = {
  id: string;
  author: string;
  text: string;
  isOwner: boolean;
  createdAt: string;
};

const MAX_MESSAGES = 80;
let memoryChat: ChatMessage[] = [];

async function readChat(): Promise<ChatMessage[]> {
  const sbUrl =
    typeof process !== "undefined"
      ? process.env["SUPABASE_URL"] || process.env["VITE_SUPABASE_URL"]
      : undefined;
  const sbKey =
    typeof process !== "undefined"
      ? process.env["SUPABASE_PUBLISHABLE_KEY"] || process.env["VITE_SUPABASE_PUBLISHABLE_KEY"]
      : undefined;

  if (sbUrl && sbKey) {
    try {
      const res = await fetch(
        `${sbUrl.replace(/\/+$/, "")}/rest/v1/crew_chat?select=*&order=created_at.asc&limit=${MAX_MESSAGES}`,
        { headers: { apikey: sbKey, Authorization: `Bearer ${sbKey}` } },
      );
      if (res.ok) {
        const rows = (await res.json()) as Array<{
          id: string;
          author: string;
          text: string;
          is_owner?: boolean;
          created_at: string;
        }>;
        memoryChat = rows.map((r) => ({
          id: r.id,
          author: r.author,
          text: r.text,
          isOwner: Boolean(r.is_owner),
          createdAt: r.created_at,
        }));
        return memoryChat;
      }
    } catch {
      // Fall through to disk/memory.
    }
  }

  try {
    const fs = await import("node:fs/promises");
    const path = await import("node:path");
    const filePath = path.resolve(process.cwd(), "data", "chat.json");
    const raw = await fs.readFile(filePath, "utf-8");
    memoryChat = JSON.parse(raw) as ChatMessage[];
    return memoryChat;
  } catch {
    return memoryChat;
  }
}

async function appendChat(msg: ChatMessage): Promise<ChatMessage[]> {
  memoryChat = [...memoryChat, msg].slice(-MAX_MESSAGES);

  const sbUrl =
    typeof process !== "undefined"
      ? process.env["SUPABASE_URL"] || process.env["VITE_SUPABASE_URL"]
      : undefined;
  const sbKey =
    typeof process !== "undefined"
      ? process.env["SUPABASE_PUBLISHABLE_KEY"] || process.env["VITE_SUPABASE_PUBLISHABLE_KEY"]
      : undefined;

  if (sbUrl && sbKey) {
    try {
      await fetch(`${sbUrl.replace(/\/+$/, "")}/rest/v1/crew_chat`, {
        method: "POST",
        headers: {
          apikey: sbKey,
          Authorization: `Bearer ${sbKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id: msg.id,
          author: msg.author,
          text: msg.text,
          is_owner: msg.isOwner,
          created_at: msg.createdAt,
        }),
      });
    } catch {
      // Fall through to disk.
    }
  }

  try {
    const fs = await import("node:fs/promises");
    const path = await import("node:path");
    const dirPath = path.resolve(process.cwd(), "data");
    await fs.mkdir(dirPath, { recursive: true });
    await fs.writeFile(
      path.join(dirPath, "chat.json"),
      JSON.stringify(memoryChat, null, 2),
      "utf-8",
    );
  } catch {
    // Ignore on read-only runtimes.
  }

  return memoryChat;
}

export const getChatMessages = createServerFn({ method: "GET" }).handler(
  async (): Promise<ChatMessage[]> => readChat(),
);

export const sendChatMessage = createServerFn({ method: "POST" })
  .inputValidator((data: { author: string; text: string; isOwner: boolean }) => data)
  .handler(async ({ data }): Promise<ChatMessage[]> => {
    const msg: ChatMessage = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      author: data.author.trim().slice(0, 32) || "Guest",
      text: data.text.trim().slice(0, 500),
      isOwner: data.isOwner,
      createdAt: new Date().toISOString(),
    };
    if (!msg.text) return readChat();
    return appendChat(msg);
  });

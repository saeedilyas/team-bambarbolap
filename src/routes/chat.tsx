import { createFileRoute } from "@tanstack/react-router";
import { MessageSquare, Send } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Reveal } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getChatMessages, sendChatMessage, type ChatMessage } from "@/lib/chat-store";
import { useDiscordProfile } from "@/lib/discord-profile";
import { useOwnerSession } from "@/lib/owner-auth";

export const Route = createFileRoute("/chat")({
  head: () => ({
    meta: [
      { title: "Live Chat — Team Bambarbola" },
      { name: "description", content: "Live crew shoutbox and chat for Team Bambarbola." },
    ],
  }),
  component: ChatPage,
});

function ChatPage() {
  const isOwner = useOwnerSession();
  const { profile } = useDiscordProfile();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [author, setAuthor] = useState("");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOwner && !author) setAuthor("Owner");
    else if (profile.connected && !author) setAuthor(profile.displayName || profile.username);
  }, [isOwner, profile.connected, profile.displayName, profile.username, author]);

  useEffect(() => {
    const load = () => {
      void getChatMessages().then(setMessages);
    };
    load();
    const timer = window.setInterval(load, 3000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    const next = await sendChatMessage({
      data: {
        author: author.trim() || "Guest",
        text: text.trim(),
        isOwner,
      },
    });
    setMessages(next);
    setText("");
    setSending(false);
    if (next.length === 0) {
      toast.error("Could not send message.");
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:py-16">
      <Reveal>
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <MessageSquare className="size-7 text-primary-glow" aria-hidden="true" />
            <div>
              <h1 className="text-3xl font-bold sm:text-4xl">Live Crew Chat</h1>
              <p className="text-xs text-muted-foreground">Auto-syncs every 3 seconds</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-300">
            <span className="size-2 rounded-full bg-emerald-400" />
            Live
          </span>
        </div>
      </Reveal>

      <div className="mt-6 flex h-[480px] flex-col overflow-hidden rounded-2xl border border-border bg-card">
        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {messages.length === 0 ? (
            <p className="py-20 text-center text-sm text-muted-foreground">
              No messages yet — say hi or call for a 5-stack!
            </p>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className="rounded-xl border border-border/60 bg-background/50 px-4 py-2.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-foreground">
                    {m.author}{" "}
                    {m.isOwner ? (
                      <span className="ml-1 rounded bg-primary/20 px-1.5 py-0.5 text-[10px] text-primary-glow">
                        Owner
                      </span>
                    ) : null}
                  </span>
                  <span className="text-muted-foreground">
                    {new Date(m.createdAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <p className="mt-1 text-sm text-foreground/90">{m.text}</p>
              </div>
            ))
          )}
          <div ref={bottomRef} />
        </div>

        <form
          onSubmit={(e) => void handleSend(e)}
          className="flex flex-col gap-2 border-t border-border bg-background/40 p-3 sm:flex-row"
        >
          <Input
            placeholder="Your name"
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            className="sm:w-40"
          />
          <Input
            placeholder="Type a message…"
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="flex-1"
          />
          <Button type="submit" disabled={sending} className="shrink-0 shadow-glow">
            <Send className="size-4" />
            Send
          </Button>
        </form>
      </div>
    </div>
  );
}

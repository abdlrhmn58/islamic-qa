"use client";

import { useState, useRef, useEffect } from "react";
import { useTranslations, useLocale } from "next-intl";
import MessageList from "./MessageList";
import InputBox from "./InputBox";
import ConversationSidebar from "./ConversationSidebar";

export interface Citation {
  source: string;
  text: string;
  score: number;
  category?: string;
  metadata?: {
    book?: string;
    chapter?: string;
    number?: number;
    hadithId?: number;
    surahName?: string;
    ayahNumber?: number;
    dataType?: string;
    chunkId?: string;
  };
}

export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
  workflow?: string;
  isLoading?: boolean;
}

function makeWelcome(t: (k: string) => string): Message {
  return { id: "welcome", role: "assistant", content: t("welcome") };
}

export default function ChatInterface() {
  const t      = useTranslations("chat");
  const locale = useLocale();

  const [messages,        setMessages]        = useState<Message[]>([makeWelcome(t)]);
  const [isLoading,       setIsLoading]       = useState(false);
  const [conversationId,  setConversationId]  = useState<string | null>(null);
  const [sidebarKey,      setSidebarKey]      = useState(0);
  const bottomRef = useRef<HTMLDivElement>(null);

  function resetToNew() {
    setConversationId(null);
    setMessages([makeWelcome(t)]);
  }

  async function loadConversation(id: string) {
    try {
      const res  = await fetch(`/api/conversations/${id}`);
      const data = await res.json();
      if (!res.ok) return;

      const loaded: Message[] = (data.messages ?? []).map((m: {
        id: string; role: "user" | "assistant"; content: string; workflow?: string
      }) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        workflow: m.workflow,
      }));

      setConversationId(id);
      setMessages(loaded.length > 0 ? loaded : [makeWelcome(t)]);
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    } catch {
      // silently fail — keep current state
    }
  }

  async function handleSend(question: string, madhab: string) {
    if (!question.trim() || isLoading) return;

    const userMsg: Message    = { id: crypto.randomUUID(), role: "user",      content: question };
    const loadingMsg: Message = { id: crypto.randomUUID(), role: "assistant", content: "", isLoading: true };

    setMessages((prev) => [...prev, userMsg, loadingMsg]);
    setIsLoading(true);
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 50);

    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question,
          madhab,
          language: locale === "ar" ? "ar" : "en",
          ...(conversationId ? { conversationId } : {}),
        }),
      });

      const data = (await res.json()) as {
        answer: string;
        citations: Citation[];
        workflow: string;
        conversationId?: string;
        error?: string;
      };

      if (data.conversationId && !conversationId) {
        setConversationId(data.conversationId);
        setSidebarKey((k) => k + 1); // refresh sidebar after first message
      }

      setMessages((prev) =>
        prev.map((m) =>
          m.id === loadingMsg.id
            ? {
                ...m,
                content: data.error ? `⚠️ ${data.error}` : data.answer,
                citations: data.citations,
                workflow: data.workflow,
                isLoading: false,
              }
            : m
        )
      );
    } catch {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === loadingMsg.id
            ? { ...m, content: `⚠️ ${t("error_network")}`, isLoading: false }
            : m
        )
      );
    } finally {
      setIsLoading(false);
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
    }
  }

  return (
    <div className="flex h-full">
      <ConversationSidebar
        key={sidebarKey}
        activeId={conversationId}
        onSelect={(id, _language) => loadConversation(id)}
        onNew={resetToNew}
      />

      <div className="flex flex-col flex-1 min-w-0">
        <MessageList messages={messages} />
        <div ref={bottomRef} />
        <InputBox onSend={handleSend} isLoading={isLoading} />
      </div>
    </div>
  );
}

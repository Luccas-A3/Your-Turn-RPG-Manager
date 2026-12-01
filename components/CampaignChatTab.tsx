"use client";

import { useState, useEffect, useRef, useCallback, FormEvent } from "react";
import { UserAvatar } from "@/components/avatar";

export interface ChatMessageItem {
  id: string;
  userId: string;
  content: string;
  createdAt: string;
  name?: string | null;
  email?: string | null;
  image?: string | null;
  role?: "master" | "player" | null;
}

interface CampaignChatTabProps {
  campaignId: string;
  currentUserId?: string | null;
  active: boolean;
}

function formatTime(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function CampaignChatTab({
  campaignId,
  currentUserId,
  active,
}: CampaignChatTabProps) {
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const latestTimestampRef = useRef<string | null>(null);

  const fetchMessages = useCallback(
    async (incremental = false) => {
      if (!campaignId) return;
      try {
        const afterParam =
          incremental && latestTimestampRef.current
            ? `?after=${encodeURIComponent(latestTimestampRef.current)}`
            : "";
        const res = await fetch(
          `/api/campaigns/${campaignId}/messages${afterParam}`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const data = await res.json();
        const incoming: ChatMessageItem[] = data.messages || [];

        if (!incremental) {
          setMessages(incoming);
          if (incoming.length > 0) {
            latestTimestampRef.current = incoming[incoming.length - 1].createdAt;
          }
        } else if (incoming.length > 0) {
          setMessages((prev) => {
            const existingIds = new Set(prev.map((m) => m.id));
            const uniqueNew = incoming.filter((m) => !existingIds.has(m.id));
            if (uniqueNew.length === 0) return prev;
            latestTimestampRef.current =
              uniqueNew[uniqueNew.length - 1].createdAt;
            return [...prev, ...uniqueNew];
          });
        }
      } finally {
        setLoading(false);
      }
    },
    [campaignId]
  );

  useEffect(() => {
    latestTimestampRef.current = null;
    setLoading(true);
    fetchMessages(false);
  }, [campaignId, fetchMessages]);

  useEffect(() => {
    if (!active) return;
    fetchMessages(true);
    const interval = setInterval(() => {
      fetchMessages(true);
    }, 2500);
    return () => clearInterval(interval);
  }, [active, fetchMessages]);

  useEffect(() => {
    if (active) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages.length, active]);

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;

    setSending(true);
    setErrorMsg("");

    try {
      const res = await fetch(`/api/campaigns/${campaignId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: text }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || "Não foi possível enviar a mensagem.");
        return;
      }

      setDraft("");
      if (data.message) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === data.message.id)) return prev;
          latestTimestampRef.current = data.message.createdAt;
          return [...prev, data.message];
        });
      } else {
        await fetchMessages(true);
      }
    } catch {
      setErrorMsg("Erro de conexão ao enviar mensagem.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div
      className="section-card"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "14px",
        padding: "18px",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
        }}
      >
        <h2 className="section-title" style={{ marginBottom: 0 }}>
          Chat da Mesa
        </h2>
        <span style={{ fontSize: "0.78rem", color: "#81c784", fontWeight: 600 }}>
          ● Ao vivo
        </span>
      </div>

      <div
        style={{
          height: "420px",
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
          gap: "12px",
          padding: "14px",
          borderRadius: "12px",
          background: "#121216",
          border: "1px solid #282832",
        }}
      >
        {loading ? (
          <p style={{ color: "var(--text-muted)", fontSize: "0.88rem", margin: 0 }}>
            Carregando mensagens...
          </p>
        ) : messages.length === 0 ? (
          <p style={{ color: "var(--text-muted)", fontSize: "0.88rem", margin: "auto 0", textAlign: "center" }}>
            Nenhuma mensagem ainda. Puxe o assunto com a party!
          </p>
        ) : (
          messages.map((msg) => {
            const isMine = Boolean(currentUserId && msg.userId === currentUserId);
            const displayName = msg.name || msg.email || "Jogador";

            return (
              <div
                key={msg.id}
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "10px",
                  flexDirection: isMine ? "row-reverse" : "row",
                }}
              >
                <UserAvatar
                  name={msg.name}
                  email={msg.email || ""}
                  image={msg.image}
                  size={38}
                />

                <div
                  style={{
                    maxWidth: "75%",
                    padding: "10px 13px",
                    borderRadius: "12px",
                    background: isMine
                      ? "rgba(124, 77, 255, 0.2)"
                      : "#1b1b22",
                    border: isMine
                      ? "1px solid rgba(124, 77, 255, 0.45)"
                      : "1px solid #2e2e38",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "10px",
                      marginBottom: "4px",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                      <span
                        style={{
                          fontSize: "0.82rem",
                          fontWeight: 700,
                          color: isMine ? "#d1c4e9" : "#fff",
                        }}
                      >
                        {displayName}
                      </span>
                      {msg.role === "master" && (
                        <span
                          style={{
                            fontSize: "0.68rem",
                            fontWeight: 700,
                            padding: "1px 6px",
                            borderRadius: "999px",
                            background: "rgba(245, 166, 35, 0.16)",
                            color: "#F5A623",
                          }}
                        >
                          Mestre
                        </span>
                      )}
                    </div>
                    <span style={{ fontSize: "0.72rem", color: "#888", flexShrink: 0 }}>
                      {formatTime(msg.createdAt)}
                    </span>
                  </div>

                  <p
                    style={{
                      margin: 0,
                      fontSize: "0.9rem",
                      lineHeight: 1.45,
                      color: "#eee",
                      whiteSpace: "pre-wrap",
                      wordBreak: "break-word",
                    }}
                  >
                    {msg.content}
                  </p>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {errorMsg && (
        <p style={{ margin: 0, fontSize: "0.84rem", color: "#ff6b6b" }}>
          {errorMsg}
        </p>
      )}

      <form
        onSubmit={handleSend}
        style={{ display: "flex", gap: "10px", alignItems: "center" }}
      >
        <input
          type="text"
          placeholder="Escreva uma mensagem para a mesa..."
          value={draft}
          maxLength={2000}
          onChange={(e) => setDraft(e.target.value)}
          disabled={sending}
          style={{ flex: 1, margin: 0 }}
        />
        <button
          type="submit"
          className="btn-add"
          disabled={sending || !draft.trim()}
          style={{ marginTop: 0, flexShrink: 0 }}
        >
          {sending ? "Enviando..." : "Enviar"}
        </button>
      </form>
    </div>
  );
}
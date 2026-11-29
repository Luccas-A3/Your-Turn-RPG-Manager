"use client";

import { useState, useEffect, useCallback, useRef, ChangeEvent } from "react";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";
import { UserAvatar } from "@/components/avatar";


interface CampaignInvite {
  id: string;
  campaignId: string;
  campaignName: string;
  campaignSystem?: string | null;
  invitedByName?: string | null;
  invitedByEmail?: string | null;
}

interface FriendItem {
  id: string;
  friendId: string;
  requesterId: string;
  status: "accepted" | "pending";
  name?: string | null;
  email: string;
  image?: string | null;
}

interface SearchUser {
  id: string;
  name?: string | null;
  email: string;
  image?: string | null;
}

interface NavbarWithSidebarProps {
  onAcceptedCampaignInvite?: () => void;
}

export function NavbarWithSidebar({
  onAcceptedCampaignInvite,
}: NavbarWithSidebarProps) {
  const { data: sessionData, refetch: refetchSession } = authClient.useSession();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarTab, setSidebarTab] = useState<"convites" | "amigos">("convites");

  const [campaignInvites, setCampaignInvites] = useState<CampaignInvite[]>([]);
  const [incomingFriends, setIncomingFriends] = useState<FriendItem[]>([]);
  const [outgoingFriends, setOutgoingFriends] = useState<FriendItem[]>([]);
  const [friends, setFriends] = useState<FriendItem[]>([]);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchUser[]>([]);
  const [searching, setSearching] = useState(false);
  const [actionFeedback, setActionFeedback] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarPreviewOverride, setAvatarPreviewOverride] = useState<string | null>(
    null
  );

  function openSidebar() {
    setSidebarOpen(true);
    loadSocialData();
  };

  const loadSocialData = useCallback(async () => {
    if (!sessionData?.user) return;
    try {
      const [invRes, friendsRes] = await Promise.all([
        fetch("/api/invites", { cache: "no-store" }),
        fetch("/api/friends", { cache: "no-store" }),
      ]);

      if (invRes.ok) {
        const invData = await invRes.json();
        setCampaignInvites(invData.invites || []);
      }

      if (friendsRes.ok) {
        const fData = await friendsRes.json();
        setFriends(fData.friends || []);
        setIncomingFriends(fData.incomingRequests || []);
        setOutgoingFriends(fData.outgoingRequests || []);
      }
    } catch {
      // ignora erro silencioso de rede
    }
  }, [sessionData]);

  useEffect(() => {
    loadSocialData();
  }, [loadSocialData]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && sidebarOpen) {
        setSidebarOpen(false);
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [sidebarOpen]);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSearchResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `/api/users/search?q=${encodeURIComponent(trimmed)}`,
          { cache: "no-store" }
        );
        if (res.ok) {
          const data = await res.json();
          setSearchResults(data.users || []);
        }
      } finally {
        setSearching(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  async function handleAvatarSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploadingAvatar(true);
    setActionFeedback("");
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/profile/avatar", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setActionFeedback(data.error || "Erro ao atualizar foto de perfil.");
        return;
      }

      setAvatarPreviewOverride(data.image);
      setActionFeedback("Foto de perfil atualizada!");
      await authClient.getSession();
      if (refetchSession) {
        await refetchSession();
      }
    } catch {
      setActionFeedback("Erro de conexão ao enviar imagem.");
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleCampaignInvite(
    memberId: string,
    action: "accept" | "decline"
  ) {
    setBusyId(memberId);
    try {
      const res = await fetch(`/api/invites/${memberId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (res.ok) {
        await loadSocialData();
        if (action === "accept" && onAcceptedCampaignInvite) {
          onAcceptedCampaignInvite();
        }
      }
    } finally {
      setBusyId(null);
    }
  }

  async function sendFriendRequest(targetUserId: string) {
    setBusyId(targetUserId);
    setActionFeedback("");
    try {
      const res = await fetch("/api/friends/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionFeedback(data.error || "Não foi possível enviar solicitação.");
        return;
      }
      setActionFeedback("Solicitação de amizade enviada!");
      await loadSocialData();
    } finally {
      setBusyId(null);
    }
  }

  async function respondFriendRequest(
    friendshipId: string,
    action: "accept" | "decline"
  ) {
    setBusyId(friendshipId);
    try {
      const res = await fetch(`/api/friends/${friendshipId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (res.ok) {
        await loadSocialData();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function removeFriend(friendshipId: string) {
    setBusyId(friendshipId);
    try {
      const res = await fetch(`/api/friends/${friendshipId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        await loadSocialData();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function sair() {
    await authClient.signOut();
    window.location.assign("/login");
  }

  const totalPending = campaignInvites.length + incomingFriends.length;
  const displayName =
    sessionData?.user?.name || sessionData?.user?.email || "usuário";
  const currentUserImage =
    avatarPreviewOverride || sessionData?.user?.image || null;

  const friendUserIds = new Set(friends.map((f) => f.friendId));
  const pendingUserIds = new Set([
    ...incomingFriends.map((f) => f.friendId),
    ...outgoingFriends.map((f) => f.friendId),
  ]);

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        style={{ display: "none" }}
        onChange={handleAvatarSelect}
      />

      <header
        className="navbar"
        style={{
          minHeight: "68px",
          padding: "12px 24px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <button
            type="button"
            onClick={openSidebar}
            aria-label="Abrir menu social"
            title="Convites e Amigos"
            style={{
              position: "relative",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: "42px",
              height: "42px",
              borderRadius: "9px",
              background: "#242424",
              border: "1px solid #333",
              color: "#F5A623",
              cursor: "pointer",
            }}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>

            {totalPending > 0 && (
              <span
                style={{
                  position: "absolute",
                  top: "-5px",
                  right: "-5px",
                  minWidth: "19px",
                  height: "19px",
                  padding: "0 5px",
                  borderRadius: "999px",
                  background: "#7c4dff",
                  color: "#fff",
                  fontSize: "0.72rem",
                  fontWeight: 700,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {totalPending}
              </span>
            )}
          </button>

          <Link href="/dashboard" className="nav-brand" style={{ gap: "10px" }}>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="30"
              height="30"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#F5A623"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="2" y="10" width="10" height="10" rx="2" />
              <path d="M12 12h4a2 2 0 0 1 2 2v4" />
              <path d="M8 2h8a2 2 0 0 1 2 2v4" />
              <circle cx="7" cy="7" r="1" fill="#F5A623" stroke="none" />
              <circle cx="7" cy="15" r="1" fill="#F5A623" stroke="none" />
              <circle cx="15" cy="15" r="1" fill="#F5A623" stroke="none" />
            </svg>
            <span className="nav-title" style={{ fontSize: "1.2rem" }}>
              Your Turn rpg
            </span>
          </Link>
        </div>

        <div className="nav-right" style={{ gap: "12px" }}>
          <button
            type="button"
            onClick={openSidebar}
            title="Abrir perfil, convites e amigos"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "10px",
              padding: "5px 10px",
              cursor: "pointer",
              color: "#fff",
            }}
          >
            <UserAvatar
              name={sessionData?.user?.name}
              email={sessionData?.user?.email}
              image={currentUserImage}
              size={54}
            />
            <span
              className="nav-username"
              id="nav-username"
              style={{
                fontSize: "0.95rem",
                fontWeight: 600,
                color: "#fff",
              }}
            >
              {displayName}
            </span>
          </button>


          <button
            className="btn-sair"
            type="button"
            onClick={sair}
            style={{
              fontSize: "0.9rem",
              padding: "8px 14px",
            }}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            Sair
          </button>
        </div>
      </header>

      {/* Backdrop + Sidebar esquerda */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0, 0, 0, 0.6)",
            backdropFilter: "blur(2px)",
            zIndex: 250,
          }}
        />
      )}

      <aside
        aria-hidden={!sidebarOpen}
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          bottom: 0,
          width: "min(360px, 88vw)",
          background: "#1a1a1a",
          borderRight: "1px solid #333",
          zIndex: 260,
          transform: sidebarOpen ? "translateX(0)" : "translateX(-100%)",
          transition: "transform 0.22s ease",
          display: "flex",
          flexDirection: "column",
          padding: "20px",
          overflowY: "auto",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: "14px",
          }}
        >
          <h2
            style={{
              fontFamily: "var(--font-cinzel), 'Cinzel', serif",
              fontSize: "1.1rem",
              color: "#F5A623",
            }}
          >
            Perfil, Convites & Amigos
          </h2>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Fechar menu"
            style={{
              background: "none",
              border: "none",
              color: "#888",
              fontSize: "1.5rem",
              cursor: "pointer",
              lineHeight: 1,
            }}
          >
            &times;
          </button>
        </div>

        {/* Cartão de perfil com upload de avatar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "12px",
            background: "#222",
            border: "1px solid #333",
            borderRadius: "10px",
            padding: "10px 12px",
            marginBottom: "16px",
          }}
        >
          <UserAvatar
            name={sessionData?.user?.name}
            email={sessionData?.user?.email}
            image={currentUserImage}
            size={44}
          />
          <div style={{ minWidth: 0, flex: 1 }}>
            <div
              style={{
                fontWeight: 600,
                fontSize: "0.88rem",
                color: "#fff",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {displayName}
            </div>
            <button
              type="button"
              disabled={uploadingAvatar}
              onClick={() => fileInputRef.current?.click()}
              style={{
                marginTop: "4px",
                background: "none",
                border: "none",
                padding: 0,
                color: "#F5A623",
                fontSize: "0.78rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {uploadingAvatar ? "Enviando foto..." : "Alterar foto de perfil"}
            </button>
          </div>
        </div>

        {/* Sub-abas da sidebar */}
        <div
          style={{
            display: "flex",
            gap: "8px",
            marginBottom: "18px",
            borderBottom: "1px solid #2e2e2e",
            paddingBottom: "10px",
          }}
        >
          <button
            type="button"
            onClick={() => setSidebarTab("convites")}
            style={{
              flex: 1,
              padding: "8px 10px",
              borderRadius: "8px",
              border: "none",
              fontWeight: 600,
              fontSize: "0.85rem",
              cursor: "pointer",
              background: sidebarTab === "convites" ? "#7c4dff" : "#252525",
              color: sidebarTab === "convites" ? "#fff" : "#aaa",
            }}
          >
            Convites {totalPending > 0 ? `(${totalPending})` : ""}
          </button>
          <button
            type="button"
            onClick={() => setSidebarTab("amigos")}
            style={{
              flex: 1,
              padding: "8px 10px",
              borderRadius: "8px",
              border: "none",
              fontWeight: 600,
              fontSize: "0.85rem",
              cursor: "pointer",
              background: sidebarTab === "amigos" ? "#7c4dff" : "#252525",
              color: sidebarTab === "amigos" ? "#fff" : "#aaa",
            }}
          >
            Amigos ({friends.length})
          </button>
        </div>

        {/* ── ABA CONVITES ── */}
        {sidebarTab === "convites" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            <div>
              <h3
                style={{
                  fontSize: "0.85rem",
                  textTransform: "uppercase",
                  letterSpacing: "0.04em",
                  color: "#F5A623",
                  marginBottom: "10px",
                }}
              >
                Convites de Campanha ({campaignInvites.length})
              </h3>

              {campaignInvites.length === 0 ? (
                <p style={{ fontSize: "0.82rem", color: "#777" }}>
                  Nenhum convite de campanha pendente.
                </p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                  {campaignInvites.map((inv) => (
                    <div
                      key={inv.id}
                      style={{
                        background: "#222",
                        border: "1px solid #333",
                        borderRadius: "10px",
                        padding: "12px",
                      }}
                    >
                      <div style={{ fontWeight: 600, color: "#fff", fontSize: "0.9rem" }}>
                        {inv.campaignName}
                      </div>
                      {inv.campaignSystem && (
                        <div style={{ fontSize: "0.78rem", color: "#aaa" }}>
                          {inv.campaignSystem}
                        </div>
                      )}
                      <div style={{ fontSize: "0.76rem", color: "#888", marginTop: "4px" }}>
                        De: {inv.invitedByName || inv.invitedByEmail || "Mestre"}
                      </div>
                      <div style={{ display: "flex", gap: "8px", marginTop: "10px" }}>
                        <button
                          type="button"
                          disabled={busyId === inv.id}
                          onClick={() => handleCampaignInvite(inv.id, "accept")}
                          style={{
                            flex: 1,
                            padding: "6px 10px",
                            borderRadius: "6px",
                            border: "none",
                            background: "#7c4dff",
                            color: "#fff",
                            fontSize: "0.8rem",
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          Aceitar
                        </button>
                        <button
                          type="button"
                          disabled={busyId === inv.id}
                          onClick={() => handleCampaignInvite(inv.id, "decline")}
                          style={{
                            flex: 1,
                            padding: "6px 10px",
                            borderRadius: "6px",
                            border: "1px solid #444",
                            background: "transparent",
                            color: "#aaa",
                            fontSize: "0.8rem",
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          Recusar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3
                style={{
                  fontSize: "0.85rem",
                  textTransform: "uppercase",
                  letterSpacing: "0.04em",
                  color: "#F5A623",
                  marginBottom: "10px",
                }}
              >
                Pedidos de Amizade ({incomingFriends.length})
              </h3>

              {incomingFriends.length === 0 ? (
                <p style={{ fontSize: "0.82rem", color: "#777" }}>
                  Nenhum pedido de amizade pendente.
                </p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                  {incomingFriends.map((req) => (
                    <div
                      key={req.id}
                      style={{
                        background: "#222",
                        border: "1px solid #333",
                        borderRadius: "10px",
                        padding: "12px",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                        <UserAvatar
                          name={req.name}
                          email={req.email}
                          image={req.image}
                          size={34}
                        />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, color: "#fff", fontSize: "0.9rem" }}>
                            {req.name || req.email}
                          </div>
                          <div style={{ fontSize: "0.78rem", color: "#888" }}>
                            {req.email}
                          </div>
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: "8px", marginTop: "10px" }}>
                        <button
                          type="button"
                          disabled={busyId === req.id}
                          onClick={() => respondFriendRequest(req.id, "accept")}
                          style={{
                            flex: 1,
                            padding: "6px 10px",
                            borderRadius: "6px",
                            border: "none",
                            background: "#7c4dff",
                            color: "#fff",
                            fontSize: "0.8rem",
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          Aceitar
                        </button>
                        <button
                          type="button"
                          disabled={busyId === req.id}
                          onClick={() => respondFriendRequest(req.id, "decline")}
                          style={{
                            flex: 1,
                            padding: "6px 10px",
                            borderRadius: "6px",
                            border: "1px solid #444",
                            background: "transparent",
                            color: "#aaa",
                            fontSize: "0.8rem",
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          Recusar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── ABA AMIGOS ── */}
        {sidebarTab === "amigos" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
            <div>
              <h3
                style={{
                  fontSize: "0.85rem",
                  textTransform: "uppercase",
                  letterSpacing: "0.04em",
                  color: "#F5A623",
                  marginBottom: "8px",
                }}
              >
                Adicionar Amigo
              </h3>
              <input
                type="text"
                placeholder="Buscar por nome ou e-mail..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setActionFeedback("");
                }}
                style={{
                  width: "100%",
                  background: "#111",
                  border: "1px solid #333",
                  borderRadius: "8px",
                  padding: "10px 12px",
                  color: "#fff",
                  fontSize: "0.85rem",
                  outline: "none",
                }}
              />

              {actionFeedback && (
                <p style={{ fontSize: "0.8rem", color: "#F5A623", marginTop: "6px" }}>
                  {actionFeedback}
                </p>
              )}

              {searching && (
                <p style={{ fontSize: "0.8rem", color: "#888", marginTop: "6px" }}>
                  Buscando...
                </p>
              )}

              {!searching && searchResults.length > 0 && (
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                    marginTop: "10px",
                  }}
                >
                  {searchResults.map((u) => {
                    const isFriend = friendUserIds.has(u.id);
                    const isPending = pendingUserIds.has(u.id);
                    return (
                      <div
                        key={u.id}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "8px",
                          background: "#222",
                          border: "1px solid #333",
                          borderRadius: "8px",
                          padding: "8px 10px",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                            minWidth: 0,
                          }}
                        >
                          <UserAvatar
                            name={u.name}
                            email={u.email}
                            image={u.image}
                            size={32}
                          />
                          <div style={{ minWidth: 0 }}>
                            <div
                              style={{
                                fontWeight: 600,
                                fontSize: "0.85rem",
                                color: "#fff",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {u.name || "Sem nome"}
                            </div>
                            <div
                              style={{
                                fontSize: "0.75rem",
                                color: "#888",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {u.email}
                            </div>
                          </div>
                        </div>

                        {isFriend ? (
                          <span style={{ fontSize: "0.75rem", color: "#81c784" }}>
                            Amigo
                          </span>
                        ) : isPending ? (
                          <span style={{ fontSize: "0.75rem", color: "#F5A623" }}>
                            Pendente
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={busyId === u.id}
                            onClick={() => sendFriendRequest(u.id)}
                            style={{
                              padding: "6px 10px",
                              borderRadius: "6px",
                              border: "none",
                              background: "#7c4dff",
                              color: "#fff",
                              fontSize: "0.78rem",
                              fontWeight: 600,
                              cursor: "pointer",
                              flexShrink: 0,
                            }}
                          >
                            Adicionar
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <h3
                style={{
                  fontSize: "0.85rem",
                  textTransform: "uppercase",
                  letterSpacing: "0.04em",
                  color: "#F5A623",
                  marginBottom: "8px",
                }}
              >
                Meus Amigos ({friends.length})
              </h3>

              {friends.length === 0 ? (
                <p style={{ fontSize: "0.82rem", color: "#777" }}>
                  Você ainda não adicionou amigos.
                </p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  {friends.map((f) => (
                    <div
                      key={f.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "8px",
                        background: "#222",
                        border: "1px solid #333",
                        borderRadius: "8px",
                        padding: "9px 10px",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                          minWidth: 0,
                        }}
                      >
                        <UserAvatar
                          name={f.name}
                          email={f.email}
                          image={f.image}
                          size={34}
                        />
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontWeight: 600,
                              fontSize: "0.85rem",
                              color: "#fff",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {f.name || f.email}
                          </div>
                          <div
                            style={{
                              fontSize: "0.75rem",
                              color: "#888",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {f.email}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busyId === f.id}
                        onClick={() => removeFriend(f.id)}
                        title="Remover amigo"
                        style={{
                          background: "none",
                          border: "none",
                          color: "#888",
                          cursor: "pointer",
                          fontSize: "0.8rem",
                        }}
                      >
                        Remover
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </aside>
    </>
  );
}
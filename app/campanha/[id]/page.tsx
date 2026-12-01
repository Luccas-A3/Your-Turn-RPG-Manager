"use client";

import { Suspense, useState, useEffect, useCallback, FormEvent } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { NavbarWithSidebar } from "@/components/NavbarWithSidebar";
import { UserAvatar } from "@/components/avatar";
import { authClient } from "@/lib/auth-client";
import { CampaignChatTab } from "@/components/CampaignChatTab";
import { DiceRollerTab } from "@/components/DiceRollerTab";
import {
  CharacterSheetModal,
  CharacterRecord,
} from "@/components/CharacterSheetModal";
import "@/styles/campanha.css";

interface SessionItem {
  id: string;
  date?: string | null;
  notes?: string | null;
}

interface MemberItem {
  id: string;
  userId: string;
  role: "master" | "player";
  status: "pending" | "accepted" | "declined";
  name?: string | null;
  email: string;
  image?: string | null;
}

interface SearchUserItem {
  id: string;
  name?: string | null;
  email: string;
  image?: string | null;
  member_status?: "pending" | "accepted" | "declined" | null;
}

interface CampaignDetail {
  id: string;
  name: string;
  system?: string | null;
  description?: string | null;
  coverImage?: string | null;
  role: "master" | "player";
  characters: CharacterRecord[];
  sessions: SessionItem[];
}

interface FriendOption {
  id: string;
  friendId: string;
  name?: string | null;
  email: string;
  image?: string | null;
}

function CampaignContent() {
  const [friends, setFriends] = useState<FriendOption[]>([]);
  const [inviteMode, setInviteMode] = useState<"amigos" | "buscar">("amigos");
  const params = useParams<{ id: string }>();
  const campaignId = params?.id;
  const router = useRouter();
  const { data: sessionData } = authClient.useSession();

  const [campaign, setCampaign] = useState<CampaignDetail | null>(null);
  const [members, setMembers] = useState<MemberItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<
    "personagens" | "sessoes" | "jogadores" | "chat" | "dados" | "configuracoes"
  >("personagens");

  // Busca e convite de jogadores (Mestre)
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchUserItem[]>([]);
  const [searchingUsers, setSearchingUsers] = useState(false);
  const [invitingUserId, setInvitingUserId] = useState<string | null>(null);
  const [inviteFeedback, setInviteFeedback] = useState("");

  // Modal de Ficha de Personagem (D&D + Inventário + Arte)
  const [charModalOpen, setCharModalOpen] = useState(false);
  const [charModalMode, setCharModalMode] = useState<"create" | "edit">("create");
  const [selectedCharacter, setSelectedCharacter] =
    useState<CharacterRecord | null>(null);

  // Formulário sessão
  const [sessDate, setSessDate] = useState("");
  const [sessNotes, setSessNotes] = useState("");

  // Modal editar sessão
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [editDate, setEditDate] = useState("");
  const [editNotes, setEditNotes] = useState("");

  // Configurações da campanha (Mestre)
  const [editCampName, setEditCampName] = useState("");
  const [editCampSystem, setEditCampSystem] = useState("");
  const [editCampDescription, setEditCampDescription] = useState("");
  const [savingCampaign, setSavingCampaign] = useState(false);
  const [settingsFeedback, setSettingsFeedback] = useState("");
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletingCampaign, setDeletingCampaign] = useState(false);

  const isMaster = campaign?.role === "master";

  const loadCampaign = useCallback(async () => {
    if (!campaignId) return;
    setLoading(true);
    try {
      const [campRes, membersRes, friendsRes] = await Promise.all([
        fetch(`/api/campaigns/${campaignId}`, { cache: "no-store" }),
        fetch(`/api/campaigns/${campaignId}/members`, { cache: "no-store" }),
        fetch("/api/friends", { cache: "no-store" }),
      ]);

      if (campRes.status === 401 || membersRes.status === 401) {
        router.replace("/login");
        return;
      }
      if (!campRes.ok) {
        router.replace("/dashboard");
        return;
      }

      const data = await campRes.json();
      setEditCampName(data.name || "");
      setEditCampSystem(data.system || "");
      setEditCampDescription(data.description || "");
      setCampaign({
        ...data,
        coverImage: data.coverImage ?? data.cover_image ?? null,
        role: data.role === "master" ? "master" : "player",
        characters: data.characters || [],
        sessions: data.sessions || [],
      });

      if (membersRes.ok) {
        const mData = await membersRes.json();
        setMembers(mData.members || []);
      }
      if (friendsRes.ok) {
        const fData = await friendsRes.json();
        setFriends(fData.friends || []);
      }
    } finally {
      setLoading(false);
    }
  }, [campaignId, router]);

  useEffect(() => {
    loadCampaign();
  }, [loadCampaign]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (editingSessionId) fecharEditModal();
        if (charModalOpen) setCharModalOpen(false);
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [editingSessionId, charModalOpen]);

  useEffect(() => {
    if (!isMaster && activeTab === "configuracoes") {
      setActiveTab("personagens");
    }
  }, [isMaster, activeTab]);

  useEffect(() => {
    if (!isMaster || !campaignId) return;
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSearchResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setSearchingUsers(true);
      try {
        const res = await fetch(
          `/api/users/search?q=${encodeURIComponent(trimmed)}&campaignId=${encodeURIComponent(campaignId)}`,
          { cache: "no-store" }
        );
        if (res.ok) {
          const data = await res.json();
          setSearchResults(data.users || []);
        }
      } finally {
        setSearchingUsers(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery, isMaster, campaignId]);

  async function convidarUsuario(targetUserId: string) {
    if (!campaignId) return;
    setInvitingUserId(targetUserId);
    setInviteFeedback("");
    try {
      const res = await fetch(`/api/campaigns/${campaignId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setInviteFeedback(data.error || "Não foi possível enviar o convite.");
        return;
      }
      setInviteFeedback("Convite enviado!");
      setSearchResults((prev) =>
        prev.map((u) =>
          u.id === targetUserId ? { ...u, member_status: "pending" } : u
        )
      );
      await loadCampaign();
    } finally {
      setInvitingUserId(null);
    }
  }

  async function removerMembro(memberId: string) {
    if (!campaignId) return;
    const res = await fetch(
      `/api/campaigns/${campaignId}/members/${memberId}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setMembers((prev) => prev.filter((m) => m.id !== memberId));
    }
  }

  async function deletarPersonagem(characterId: string) {
    if (!campaignId) return;
    const confirmed = window.confirm(
      "Tem certeza de que deseja excluir este personagem? Essa ação não pode ser desfeita."
    );
    if (!confirmed) return;

    const res = await fetch(
      `/api/campaigns/${campaignId}/characters/${characterId}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setCampaign((prev) =>
        prev
          ? {
              ...prev,
              characters: prev.characters.filter((c) => c.id !== characterId),
            }
          : prev
      );
      if (selectedCharacter?.id === characterId) {
        setSelectedCharacter(null);
        setCharModalOpen(false);
      }
    }
  }

  async function adicionarSessao(e: FormEvent) {
    e.preventDefault();
    if (!campaignId || !isMaster) return;

    const res = await fetch(`/api/campaigns/${campaignId}/sessions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        date: sessDate || null,
        notes: sessNotes.trim(),
      }),
    });

    if (res.ok) {
      setSessDate("");
      setSessNotes("");
      await loadCampaign();
    }
  }

  async function deletarSessao(sessionId: string) {
    if (!campaignId || !isMaster) return;
    const res = await fetch(
      `/api/campaigns/${campaignId}/sessions/${sessionId}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setCampaign((prev) =>
        prev
          ? {
              ...prev,
              sessions: prev.sessions.filter((s) => s.id !== sessionId),
            }
          : prev
      );
    }
  }

  function abrirEditModal(s: SessionItem) {
    setEditingSessionId(s.id);
    setEditDate(s.date || "");
    setEditNotes(s.notes || "");
  }

  function fecharEditModal() {
    setEditingSessionId(null);
    setEditDate("");
    setEditNotes("");
  }

  async function salvarEdicao(e: FormEvent) {
    e.preventDefault();
    if (!campaignId || !editingSessionId || !isMaster) return;

    const res = await fetch(
      `/api/campaigns/${campaignId}/sessions/${editingSessionId}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: editDate || null,
          notes: editNotes.trim(),
        }),
      }
    );

    if (res.ok) {
      fecharEditModal();
      await loadCampaign();
    }
  }

  async function salvarConfiguracoesCampanha(e: FormEvent) {
    e.preventDefault();
    if (!campaignId || !isMaster) return;
    const trimmedName = editCampName.trim();
    if (!trimmedName) {
      setSettingsFeedback("O nome da campanha é obrigatório.");
      return;
    }

    setSavingCampaign(true);
    setSettingsFeedback("");
    try {
      const res = await fetch(`/api/campaigns/${campaignId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          system: editCampSystem.trim(),
          description: editCampDescription.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSettingsFeedback(
          data.error || "Não foi possível salvar as alterações."
        );
        return;
      }

      setCampaign((prev) =>
        prev
          ? {
              ...prev,
              name: data.campaign?.name ?? trimmedName,
              system: data.campaign?.system ?? (editCampSystem.trim() || null),
              description:
                data.campaign?.description ??
                (editCampDescription.trim() || null),
            }
          : prev
      );
      setSettingsFeedback("Campanha atualizada com sucesso!");
    } catch {
      setSettingsFeedback("Erro de conexão ao salvar alterações.");
    } finally {
      setSavingCampaign(false);
    }
  }

  async function excluirCampanha() {
    if (!campaignId || !isMaster) return;
    setDeletingCampaign(true);
    try {
      const res = await fetch(`/api/campaigns/${campaignId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        router.replace("/dashboard");
      } else {
        const data = await res.json().catch(() => ({}));
        setSettingsFeedback(
          data.error || "Não foi possível excluir a campanha."
        );
        setConfirmDeleteOpen(false);
      }
    } finally {
      setDeletingCampaign(false);
    }
  }

  const activeMembers = members.filter((m) => m.status === "accepted");
  const pendingInvites = members.filter((m) => m.status === "pending");

  function renderMemberCard(m: MemberItem) {
    return (
      <div
        key={m.id}
        className="item-card"
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "16px",
          padding: "14px 18px",
          marginBottom: 0,
        }}
      >
        <div
          className="item-info"
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            gap: "16px",
            textAlign: "left",
            minWidth: 0,
            flex: 1,
          }}
        >
          <UserAvatar
            name={m.name}
            email={m.email}
            image={m.image}
            size={54}
          />
          <div style={{ minWidth: 0 }}>
            <h3
              className="item-title"
              style={{
                fontSize: "1.02rem",
                lineHeight: 1.3,
                marginBottom: "3px",
              }}
            >
              {m.name || m.email}{" "}
              <span
                style={{
                  fontSize: "0.78rem",
                  fontWeight: 600,
                  marginLeft: "6px",
                  color: m.role === "master" ? "#F5A623" : "#b39ddb",
                }}
              >
                ({m.role === "master" ? "Mestre" : "Player"})
              </span>
            </h3>
            <p
              className="item-sub"
              style={{
                fontSize: "0.9rem",
                lineHeight: 1.35,
                marginBottom: "2px",
              }}
            >
              {m.email}
            </p>
            <p
              className="item-sub2"
              style={{
                fontSize: "0.86rem",
                lineHeight: 1.35,
                color: m.status === "pending" ? "#F5A623" : undefined,
              }}
            >
              {m.status === "pending"
                ? "Convite pendente"
                : "Participando da campanha"}
            </p>
          </div>
        </div>

        {isMaster && m.role !== "master" && (
          <button
            type="button"
            className="item-delete"
            onClick={() => removerMembro(m.id)}
            title={
              m.status === "pending" ? "Cancelar convite" : "Remover jogador"
            }
            style={{ flexShrink: 0 }}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6l-1 14H6L5 6" />
              <path d="M10 11v6" />
              <path d="M14 11v6" />
            </svg>
          </button>
        )}
      </div>
    );
  }

  return (
    <>
      <NavbarWithSidebar onAcceptedCampaignInvite={loadCampaign} />

      {/* ── HERO DE CAPA DA CAMPANHA (ACIMA DA LINHA DE DIVISÃO) ── */}
      <section
        className="campaign-hero-banner"
        style={{
          position: "relative",
          minHeight: "370px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#1a1a1a",
          overflow: "hidden",
        }}
      >
        {/* Imagem de capa: opaca em cima e gradualmente transparente embaixo */}
        {campaign?.coverImage && (
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              inset: 0,
              backgroundImage: `url(${campaign.coverImage})`,
              backgroundSize: "cover",
              backgroundPosition: "center 32%",
              WebkitMaskImage:
                "linear-gradient(180deg, rgba(0, 0, 0, 1) 0%, rgba(0, 0, 0, 0.85) 38%, rgba(0, 0, 0, 0.35) 72%, rgba(0, 0, 0, 0) 100%)",
              maskImage:
                "linear-gradient(180deg, rgba(0, 0, 0, 1) 0%, rgba(0, 0, 0, 0.85) 38%, rgba(0, 0, 0, 0.35) 72%, rgba(0, 0, 0, 0) 100%)",
              pointerEvents: "none",
            }}
          />
        )}

        {/* Vinheta suave apenas no topo p/ legibilidade dos textos, zerando embaixo */}
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            background:
              "linear-gradient(180deg, rgba(16, 16, 18, 0.52) 0%, rgba(18, 18, 20, 0.22) 55%, rgba(26, 26, 26, 0) 100%)",
            pointerEvents: "none",
          }}
        />

        {/* Conteúdo sobre a imagem: Voltar + Título, Badge, Sistema e Descrição */}
        <div
          style={{
            position: "relative",
            zIndex: 1,
            maxWidth: "1120px",
            width: "100%",
            margin: "0 auto",
            padding: "24px 24px 18px",
          }}
        >
          <Link
            href="/dashboard"
            className="btn-voltar"
            style={{ marginBottom: "14px" }}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="12 19 5 12 12 5" />
            </svg>
            Voltar
          </Link>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              flexWrap: "wrap",
            }}
          >
            <h1
              className="camp-name"
              id="camp-name-display"
              style={{
                margin: 0,
                textShadow: "0 2px 14px rgba(0, 0, 0, 0.85)",
              }}
            >
              {loading ? "Carregando..." : campaign?.name || "—"}
            </h1>
            {campaign && (
              <span
                style={{
                  fontSize: "0.75rem",
                  fontWeight: 600,
                  padding: "3px 10px",
                  borderRadius: "999px",
                  background: isMaster
                    ? "rgba(245, 166, 35, 0.18)"
                    : "rgba(124, 77, 255, 0.24)",
                  color: isMaster ? "#F5A623" : "#d1c4e9",
                  border: `1px solid ${
                    isMaster
                      ? "rgba(245, 166, 35, 0.45)"
                      : "rgba(124, 77, 255, 0.5)"
                  }`,
                }}
              >
                {isMaster ? "Mestre" : "Player"}
              </span>
            )}
          </div>

          {campaign?.system && (
            <p
              className="camp-system"
              id="camp-system-display"
              style={{
                marginTop: "6px",
                textShadow: "0 1px 10px rgba(0, 0, 0, 0.9)",
              }}
            >
              {campaign.system}
            </p>
          )}

          {campaign?.description && (
            <p
              className="camp-desc"
              id="camp-desc-display"
              style={{
                marginTop: "8px",
                maxWidth: "760px",
                textShadow: "0 1px 12px rgba(0, 0, 0, 0.92)",
              }}
            >
              {campaign.description}
            </p>
          )}
        </div>

        {/* Abas posicionadas no final da transição */}
        <div
          style={{
            position: "relative",
            zIndex: 1,
            maxWidth: "1120px",
            width: "100%",
            margin: "0 auto",
            padding: "0 24px",
          }}
        >
          <div className="tabs" style={{ marginBottom: 0 }}>
            <button
              type="button"
              className={`tab ${activeTab === "personagens" ? "active" : ""}`}
              onClick={() => setActiveTab("personagens")}
            >
              Personagens
            </button>
            <button
              type="button"
              className={`tab ${activeTab === "sessoes" ? "active" : ""}`}
              onClick={() => setActiveTab("sessoes")}
            >
              Sessões
            </button>
            <button
              type="button"
              className={`tab ${activeTab === "jogadores" ? "active" : ""}`}
              onClick={() => setActiveTab("jogadores")}
            >
              Jogadores
            </button>
            <button
              type="button"
              className={`tab ${activeTab === "chat" ? "active" : ""}`}
              onClick={() => setActiveTab("chat")}
            >
              Chat
            </button>
            <button
              type="button"
              className={`tab ${activeTab === "dados" ? "active" : ""}`}
              onClick={() => setActiveTab("dados")}
            >
              Dados
            </button>
            {isMaster && (
              <button
                type="button"
                className={`tab ${activeTab === "configuracoes" ? "active" : ""}`}
                onClick={() => {
                  setSettingsFeedback("");
                  setActiveTab("configuracoes");
                }}
              >
                Configurações
              </button>
            )}
          </div>
        </div>
      </section>

      <main className="content" style={{ paddingTop: "24px" }}>
        {/* ── ABA PERSONAGENS ── */}
        <div
          className={`tab-panel ${activeTab === "personagens" ? "" : "hidden"}`}
          id="panel-personagens"
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "12px",
              marginBottom: "16px",
              flexWrap: "wrap",
            }}
          >
            <h2 className="section-title" style={{ marginBottom: 0 }}>
              Personagens
            </h2>
            <button
              type="button"
              className="btn-add"
              style={{ marginTop: 0 }}
              onClick={() => {
                setCharModalMode("create");
                setSelectedCharacter(null);
                setCharModalOpen(true);
              }}
            >
              + Novo Personagem
            </button>
          </div>

          <div
            id="char-list"
            style={{ display: "flex", flexDirection: "column", gap: "12px" }}
          >
            {(campaign?.characters || []).map((c) => {
              const s = c.sheetData;
              return (
                <div
                  key={c.id}
                  className="item-card"
                  style={{
                    marginBottom: 0,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "14px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "14px",
                      minWidth: 0,
                      flex: 1,
                    }}
                  >
                    {c.portraitUrl && (
                      <img
                        src={c.portraitUrl}
                        alt={c.name}
                        style={{
                          width: "52px",
                          height: "68px",
                          borderRadius: "10px",
                          objectFit: "cover",
                          objectPosition: "top center",
                          border: "1px solid rgba(245, 166, 35, 0.35)",
                          flexShrink: 0,
                        }}
                      />
                    )}
                    <div className="item-info" style={{ minWidth: 0 }}>
                      <h3 className="item-title">
                        {c.name}{" "}
                        {s?.race && (
                          <span
                            style={{
                              fontSize: "0.82rem",
                              color: "#bbb",
                              fontWeight: 500,
                            }}
                          >
                            · {s.race}
                          </span>
                        )}
                      </h3>
                      <p className="item-sub">
                        {c.charClass || "Sem classe"} - Nível {c.level}
                        {s
                          ? ` · PV ${s.currentHp}/${s.maxHp} · CA ${s.armorClass}`
                          : ""}
                      </p>
                      <p className="item-sub2">
                        Jogador: {c.player || "—"}
                        {s
                          ? ` · Inventário: ${s.inventory.length} item(ns)`
                          : ""}
                      </p>
                    </div>
                  </div>

                  <div
                    className="item-actions"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      flexShrink: 0,
                    }}
                  >
                    <button
                      type="button"
                      className="item-edit"
                      title="Ver / Editar ficha e inventário"
                      onClick={() => {
                        setSelectedCharacter(c);
                        setCharModalMode("edit");
                        setCharModalOpen(true);
                      }}
                    >
                      Ficha
                    </button>
                    {isMaster && (
                      <button
                        type="button"
                        className="item-delete"
                        onClick={() => deletarPersonagem(c.id)}
                        title="Excluir"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="15"
                          height="15"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6l-1 14H6L5 6" />
                          <path d="M10 11v6" />
                          <path d="M14 11v6" />
                        </svg>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ── ABA SESSÕES ── */}
        <div
          className={`tab-panel ${activeTab === "sessoes" ? "" : "hidden"}`}
          id="panel-sessoes"
        >
          {isMaster && (
            <form className="section-card" onSubmit={adicionarSessao}>
              <h2 className="section-title">Adicionar Sessão</h2>
              <input
                id="sess-date"
                type="date"
                value={sessDate}
                onChange={(e) => setSessDate(e.target.value)}
              />
              <textarea
                id="sess-notes"
                placeholder="Notas da sessão"
                rows={5}
                value={sessNotes}
                onChange={(e) => setSessNotes(e.target.value)}
              />
              <button className="btn-add" type="submit">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                Adicionar Sessão
              </button>
            </form>
          )}

          <div id="sess-list">
            {(campaign?.sessions || []).map((s, i) => {
              const dateDisplay = s.date
                ? s.date.split("-").reverse().join("/")
                : "—";
              return (
                <div key={s.id} className="item-card">
                  <div className="item-info">
                    <h3 className="item-title">Sessão #{i + 1}</h3>
                    <p
                      className="item-sub"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {dateDisplay}
                    </p>
                    <p className="item-notes">{s.notes || ""}</p>
                  </div>
                  {isMaster && (
                    <div className="item-actions">
                      <button
                        type="button"
                        className="item-edit"
                        onClick={() => abrirEditModal(s)}
                        title="Editar"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="15"
                          height="15"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        className="item-delete"
                        onClick={() => deletarSessao(s.id)}
                        title="Excluir"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="15"
                          height="15"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6l-1 14H6L5 6" />
                          <path d="M10 11v6" />
                          <path d="M14 11v6" />
                        </svg>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* ── ABA JOGADORES / CONVITES ── */}
        <div
          className={`tab-panel ${activeTab === "jogadores" ? "" : "hidden"}`}
          id="panel-jogadores"
        >
          {isMaster && (
            <div className="section-card">
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "12px",
                  flexWrap: "wrap",
                  marginBottom: "14px",
                }}
              >
                <h2 className="section-title" style={{ marginBottom: 0 }}>
                  Convidar Jogador
                </h2>

                <div style={{ display: "flex", gap: "8px" }}>
                  <button
                    type="button"
                    onClick={() => {
                      setInviteMode("amigos");
                      setInviteFeedback("");
                    }}
                    style={{
                      padding: "6px 12px",
                      borderRadius: "8px",
                      border: "1px solid #333",
                      fontSize: "0.82rem",
                      fontWeight: 600,
                      cursor: "pointer",
                      background:
                        inviteMode === "amigos" ? "#7c4dff" : "#161616",
                      color: inviteMode === "amigos" ? "#fff" : "#aaa",
                    }}
                  >
                    Amigos ({friends.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInviteMode("buscar");
                      setInviteFeedback("");
                    }}
                    style={{
                      padding: "6px 12px",
                      borderRadius: "8px",
                      border: "1px solid #333",
                      fontSize: "0.82rem",
                      fontWeight: 600,
                      cursor: "pointer",
                      background:
                        inviteMode === "buscar" ? "#7c4dff" : "#161616",
                      color: inviteMode === "buscar" ? "#fff" : "#aaa",
                    }}
                  >
                    Pesquisar usuário
                  </button>
                </div>
              </div>

              {inviteFeedback && (
                <p
                  style={{
                    fontSize: "0.85rem",
                    color: "#F5A623",
                    marginBottom: "10px",
                  }}
                >
                  {inviteFeedback}
                </p>
              )}

              {/* Sub-aba: Amigos */}
              {inviteMode === "amigos" && (
                <div>
                  {friends.length === 0 ? (
                    <p
                      style={{
                        fontSize: "0.85rem",
                        color: "var(--text-muted)",
                      }}
                    >
                      Você ainda não tem amigos adicionados. Abra o menu no
                      canto superior esquerdo para buscar e adicionar amigos.
                    </p>
                  ) : (
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "8px",
                      }}
                    >
                      {friends.map((friend) => {
                        const existingMember = members.find(
                          (m) => m.userId === friend.friendId
                        );
                        const isAccepted =
                          existingMember?.status === "accepted";
                        const isPending = existingMember?.status === "pending";

                        return (
                          <div
                            key={friend.id}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: "12px",
                              padding: "10px 12px",
                              borderRadius: "10px",
                              background: "#161616",
                              border: "1px solid #2e2e2e",
                            }}
                          >
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "10px",
                              }}
                            >
                              <UserAvatar
                                name={friend.name}
                                email={friend.email}
                                image={friend.image}
                                size={36}
                              />
                              <div>
                                <div style={{ fontWeight: 600, color: "#fff" }}>
                                  {friend.name || "Sem nome"}
                                </div>
                                <div
                                  style={{
                                    fontSize: "0.8rem",
                                    color: "var(--text-muted)",
                                  }}
                                >
                                  {friend.email}
                                </div>
                              </div>
                            </div>

                            {isAccepted ? (
                              <span
                                style={{
                                  fontSize: "0.78rem",
                                  color: "#81c784",
                                  fontWeight: 600,
                                }}
                              >
                                Na campanha
                              </span>
                            ) : isPending ? (
                              <span
                                style={{
                                  fontSize: "0.78rem",
                                  color: "#F5A623",
                                  fontWeight: 600,
                                }}
                              >
                                Convite pendente
                              </span>
                            ) : (
                              <button
                                type="button"
                                className="btn-add"
                                style={{ marginTop: 0 }}
                                disabled={invitingUserId === friend.friendId}
                                onClick={() => convidarUsuario(friend.friendId)}
                              >
                                {invitingUserId === friend.friendId
                                  ? "Convidando..."
                                  : "Convidar"}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Sub-aba: Pesquisar usuário */}
              {inviteMode === "buscar" && (
                <div>
                  <input
                    type="text"
                    placeholder="Pesquisar usuário por nome ou e-mail..."
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setInviteFeedback("");
                    }}
                  />

                  {searchingUsers && (
                    <p
                      style={{
                        fontSize: "0.82rem",
                        color: "var(--text-muted)",
                        marginTop: "8px",
                      }}
                    >
                      Buscando usuários...
                    </p>
                  )}

                  {!searchingUsers && searchResults.length > 0 && (
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "8px",
                        marginTop: "12px",
                      }}
                    >
                      {searchResults.map((u) => {
                        const existingMember = members.find(
                          (m) => m.userId === u.id
                        );
                        const alreadyActive =
                          u.member_status === "accepted" ||
                          existingMember?.status === "accepted";
                        const alreadyPending =
                          u.member_status === "pending" ||
                          existingMember?.status === "pending";

                        return (
                          <div
                            key={u.id}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: "12px",
                              padding: "10px 12px",
                              borderRadius: "10px",
                              background: "#161616",
                              border: "1px solid #2e2e2e",
                            }}
                          >
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "10px",
                              }}
                            >
                              <UserAvatar
                                name={u.name}
                                email={u.email}
                                image={u.image}
                                size={36}
                              />
                              <div>
                                <div style={{ fontWeight: 600, color: "#fff" }}>
                                  {u.name || "Sem nome"}
                                </div>
                                <div
                                  style={{
                                    fontSize: "0.8rem",
                                    color: "var(--text-muted)",
                                  }}
                                >
                                  {u.email}
                                </div>
                              </div>
                            </div>

                            {alreadyActive ? (
                              <span
                                style={{
                                  fontSize: "0.78rem",
                                  color: "#81c784",
                                  fontWeight: 600,
                                }}
                              >
                                Na campanha
                              </span>
                            ) : alreadyPending ? (
                              <span
                                style={{
                                  fontSize: "0.78rem",
                                  color: "#F5A623",
                                  fontWeight: 600,
                                }}
                              >
                                Convite pendente
                              </span>
                            ) : (
                              <button
                                type="button"
                                className="btn-add"
                                style={{ marginTop: 0 }}
                                disabled={invitingUserId === u.id}
                                onClick={() => convidarUsuario(u.id)}
                              >
                                {invitingUserId === u.id
                                  ? "Convidando..."
                                  : "Convidar"}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Lista de membros na campanha e convites pendentes */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "20px",
              marginTop: "16px",
            }}
          >
            <div>
              <h3
                className="section-title"
                style={{ fontSize: "1rem", marginBottom: "10px" }}
              >
                Na Campanha ({activeMembers.length})
              </h3>
              {activeMembers.length === 0 ? (
                <p
                  style={{
                    fontSize: "0.85rem",
                    color: "var(--text-muted)",
                  }}
                >
                  Nenhum membro na campanha ainda.
                </p>
              ) : (
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "12px",
                  }}
                >
                  {activeMembers.map(renderMemberCard)}
                </div>
              )}
            </div>

            {pendingInvites.length > 0 && (
              <div>
                <h3
                  className="section-title"
                  style={{
                    fontSize: "1rem",
                    marginBottom: "10px",
                    color: "#F5A623",
                  }}
                >
                  Convites Pendentes ({pendingInvites.length})
                </h3>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "12px",
                  }}
                >
                  {pendingInvites.map(renderMemberCard)}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ── ABA CHAT AO VIVO ── */}
        <div
          className={`tab-panel ${activeTab === "chat" ? "" : "hidden"}`}
          id="panel-chat"
        >
          <CampaignChatTab
            campaignId={campaignId || ""}
            currentUserId={sessionData?.user?.id}
            active={activeTab === "chat"}
          />
        </div>

        {/* ── ABA SIMULADOR DE DADOS ── */}
        <div
          className={`tab-panel ${activeTab === "dados" ? "" : "hidden"}`}
          id="panel-dados"
        >
          <DiceRollerTab />
        </div>

        {/* ── ABA CONFIGURAÇÕES (MESTRE) ── */}
        {isMaster && (
          <div
            className={`tab-panel ${activeTab === "configuracoes" ? "" : "hidden"}`}
            id="panel-configuracoes"
          >
            <form className="section-card" onSubmit={salvarConfiguracoesCampanha}>
              <h2 className="section-title">Editar Campanha</h2>

              <div className="form-grid" style={{ gridTemplateColumns: "1fr" }}>
                <input
                  type="text"
                  placeholder="Nome da campanha"
                  value={editCampName}
                  onChange={(e) => setEditCampName(e.target.value)}
                  required
                />
                <input
                  type="text"
                  placeholder="Sistema (ex: D&D 5e, Tormenta20)"
                  value={editCampSystem}
                  onChange={(e) => setEditCampSystem(e.target.value)}
                />
                <textarea
                  placeholder="Descrição da campanha"
                  rows={4}
                  value={editCampDescription}
                  onChange={(e) => setEditCampDescription(e.target.value)}
                />
              </div>

              {settingsFeedback && (
                <p
                  style={{
                    marginTop: "10px",
                    fontSize: "0.85rem",
                    color: settingsFeedback.includes("sucesso")
                      ? "#81c784"
                      : "#ff6b6b",
                  }}
                >
                  {settingsFeedback}
                </p>
              )}

              <button
                className="btn-add"
                type="submit"
                disabled={savingCampaign}
                style={{ marginTop: "12px" }}
              >
                {savingCampaign ? "Salvando..." : "Salvar alterações"}
              </button>
            </form>

            <div
              className="section-card"
              style={{
                marginTop: "18px",
                borderColor: "rgba(255, 107, 107, 0.35)",
              }}
            >
              <h2 className="section-title" style={{ color: "#ff6b6b" }}>
                Excluir Campanha
              </h2>
              <p
                style={{
                  fontSize: "0.88rem",
                  color: "var(--text-muted)",
                  marginBottom: "14px",
                  lineHeight: 1.5,
                }}
              >
                Essa ação remove permanentemente a campanha, seus personagens,
                sessões e vínculos de jogadores. Não pode ser desfeita.
              </p>

              {!confirmDeleteOpen ? (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(true)}
                  style={{
                    padding: "9px 16px",
                    borderRadius: "8px",
                    border: "1px solid rgba(255, 107, 107, 0.5)",
                    background: "rgba(255, 107, 107, 0.14)",
                    color: "#ff6b6b",
                    fontWeight: 600,
                    fontSize: "0.85rem",
                    cursor: "pointer",
                  }}
                >
                  Excluir campanha
                </button>
              ) : (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    flexWrap: "wrap",
                  }}
                >
                  <button
                    type="button"
                    disabled={deletingCampaign}
                    onClick={excluirCampanha}
                    style={{
                      padding: "9px 16px",
                      borderRadius: "8px",
                      border: "none",
                      background: "#e53935",
                      color: "#fff",
                      fontWeight: 600,
                      fontSize: "0.85rem",
                      cursor: "pointer",
                    }}
                  >
                    {deletingCampaign ? "Excluindo..." : "Confirmar exclusão"}
                  </button>
                  <button
                    type="button"
                    disabled={deletingCampaign}
                    onClick={() => setConfirmDeleteOpen(false)}
                    style={{
                      padding: "9px 14px",
                      borderRadius: "8px",
                      border: "1px solid #444",
                      background: "transparent",
                      color: "#ccc",
                      fontWeight: 600,
                      fontSize: "0.85rem",
                      cursor: "pointer",
                    }}
                  >
                    Cancelar
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Modal Ficha de Personagem (D&D + Inventário + Arte) */}
      <CharacterSheetModal
        open={charModalOpen}
        mode={charModalMode}
        initialCharacter={selectedCharacter}
        campaignId={campaignId || ""}
        onClose={() => setCharModalOpen(false)}
        onDelete={deletarPersonagem}
        onSaved={async () => {
          await loadCampaign();
        }}
      />

      {/* Modal editar sessão */}
      {isMaster && (
        <div
          className={`modal-overlay ${editingSessionId ? "active" : ""}`}
          id="edit-modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) fecharEditModal();
          }}
        >
          <div className="modal">
            <div className="modal-header">
              <h2 className="modal-title">Editar Sessão</h2>
              <button
                className="modal-close"
                type="button"
                onClick={fecharEditModal}
              >
                &times;
              </button>
            </div>
            <form onSubmit={salvarEdicao}>
              <div className="modal-body">
                <div className="field">
                  <label htmlFor="edit-date">Data</label>
                  <input
                    id="edit-date"
                    type="date"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="edit-notes">Notas</label>
                  <textarea
                    id="edit-notes"
                    rows={5}
                    placeholder="Notas da sessão"
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button className="btn-criar" type="submit">
                  Salvar
                </button>
                <button
                  className="btn-cancelar"
                  type="button"
                  onClick={fecharEditModal}
                >
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

export default function CampaignPage() {
  return (
    <Suspense
      fallback={
        <main className="content">
          <p className="empty-sub">Carregando campanha...</p>
        </main>
      }
    >
      <CampaignContent />
    </Suspense>
  );
}

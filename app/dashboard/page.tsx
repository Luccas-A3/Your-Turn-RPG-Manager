"use client";

import {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
  ChangeEvent,
  FormEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { NavbarWithSidebar } from "@/components/NavbarWithSidebar";
import "@/styles/dashboard.css";
import "@/styles/dashboard-new.css";

interface CampaignSummary {
  id: string;
  name: string;
  system?: string | null;
  description?: string | null;
  coverImage?: string | null;
  createdAt?: string | null;
  lastAccessedAt?: string | null;
  role: "master" | "player";
  sessionsCount: number;
  playersCount: number;
}

export default function DashboardPage() {
  const router = useRouter();
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  const [campaigns, setCampaigns] = useState<CampaignSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [uploadingCoverForId, setUploadingCoverForId] = useState<string | null>(
    null
  );
  const [targetCoverCampaignId, setTargetCoverCampaignId] = useState<
    string | null
  >(null);

  // Modal nova campanha
  const [modalOpen, setModalOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newSystem, setNewSystem] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newCoverFile, setNewCoverFile] = useState<File | null>(null);
  const [creating, setCreating] = useState(false);
  const MAX_COVER_BYTES = 7 * 1024 * 1024; // 7 MB
  const [newCoverError, setNewCoverError] = useState("")

  const loadDashboardData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/campaigns", { cache: "no-store" });
      if (res.status === 401) {
        router.replace("/login");
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setCampaigns(data.campaigns || []);
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  // Ordenadas por acesso mais recente para o carrossel "Acesso rápido"
  const recentCampaigns = useMemo(() => {
    return [...campaigns].sort((a, b) => {
      const tA = new Date(a.lastAccessedAt || a.createdAt || 0).getTime();
      const tB = new Date(b.lastAccessedAt || b.createdAt || 0).getTime();
      return tB - tA;
    });
  }, [campaigns]);

  useEffect(() => {
    if (activeIndex >= recentCampaigns.length) {
      setActiveIndex(0);
    }
  }, [recentCampaigns.length, activeIndex]);

  function openCoverPicker(campaignId: string) {
    setTargetCoverCampaignId(campaignId);
    coverInputRef.current?.click();
  }

  async function handleCoverFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    const campaignId = targetCoverCampaignId;
    if (!file || !campaignId) return;

    setUploadingCoverForId(campaignId);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch(`/api/campaigns/${campaignId}/cover`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Erro ao enviar capa da campanha.");
        return;
      }

      setCampaigns((prev) =>
        prev.map((c) =>
          c.id === campaignId ? { ...c, coverImage: data.coverImage } : c
        )
      );
    } finally {
      setUploadingCoverForId(null);
      setTargetCoverCampaignId(null);
    }
  }

  async function handleCreateCampaign(e: FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;

    if (newCoverFile && newCoverFile.size > MAX_COVER_BYTES) {
      setNewCoverError("A imagem de capa não pode passar de 7 MB.");
      return;
    }

    setNewCoverError("");
    setCreating(true);
    try {
      const res = await fetch("/api/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          system: newSystem.trim(),
          description: newDescription.trim(),
        }),
      });
      if (!res.ok) return;
      const created = await res.json();
      const createdId = created.id || created.campaign?.id;

      // Se o Mestre escolheu uma capa no modal, envia para o Vercel Blob
      if (createdId && newCoverFile) {
        const fd = new FormData();
        fd.append("file", newCoverFile);
        await fetch(`/api/campaigns/${createdId}/cover`, {
          method: "POST",
          body: fd,
        });
      }

      setNewName("");
      setNewSystem("");
      setNewDescription("");
      setNewCoverFile(null);
      setNewCoverError("");
      setModalOpen(false);
      await loadDashboardData();
    } finally {
      setCreating(false);
    }
  }

  function prevSlide() {
    if (recentCampaigns.length <= 1) return;
    setActiveIndex((prev) =>
      prev === 0 ? recentCampaigns.length - 1 : prev - 1
    );
  }

  function nextSlide() {
    if (recentCampaigns.length <= 1) return;
    setActiveIndex((prev) =>
      prev === recentCampaigns.length - 1 ? 0 : prev + 1
    );
  }
  function handleNewCoverChange(e: ChangeEvent<HTMLInputElement>) {
  const file = e.target.files?.[0] || null;
  setNewCoverError("");

  if (!file) {
    setNewCoverFile(null);
    return;
  }

  if (file.size > MAX_COVER_BYTES) {
    // Limpa o valor do <input type="file"> para não manter o arquivo inválido selecionado
    e.target.value = "";
    setNewCoverFile(null);
    setNewCoverError("A imagem de capa não pode passar de 7 MB.");
    return;
  }

  setNewCoverFile(file);
  }

  function getSlideClass(index: number) {
    const total = recentCampaigns.length;
    if (total === 1) return "is-active";
    if (index === activeIndex) return "is-active";
    const prevIdx = (activeIndex - 1 + total) % total;
    const nextIdx = (activeIndex + 1) % total;
    if (index === prevIdx) return "is-prev";
    if (index === nextIdx) return "is-next";
    return "is-hidden";
  }

  return (
    <div className="dash-wrapper">
      <input
        ref={coverInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        style={{ display: "none" }}
        onChange={handleCoverFileChange}
      />

      <NavbarWithSidebar onAcceptedCampaignInvite={loadDashboardData} />

      <main className="dash-container">
        {/* ── ACESSO RÁPIDO (CARROSSEL SOBREPOSTO) ── */}
        {!loading && recentCampaigns.length > 0 && (
          <section className="quick-access-section">
            <h1 className="quick-access-title">Acesso rápido</h1>

            <div className="carousel-stage">
              {recentCampaigns.length > 1 && (
                <button
                  type="button"
                  className="carousel-nav-btn prev"
                  onClick={prevSlide}
                  aria-label="Campanha anterior"
                >
                  ‹
                </button>
              )}

              {recentCampaigns.map((camp, idx) => {
                const slideClass = getSlideClass(idx);
                const isActive = slideClass === "is-active";

                return (
                  <div
                    key={camp.id}
                    className={`carousel-card ${slideClass}`}
                    onClick={() => {
                      if (!isActive) {
                        setActiveIndex(idx);
                      } else {
                        router.push(`/campanha/${camp.id}`);
                      }
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        if (!isActive) setActiveIndex(idx);
                        else router.push(`/campanha/${camp.id}`);
                      }
                    }}
                  >
                    {camp.coverImage ? (
                      <img
                        src={camp.coverImage}
                        alt={camp.name}
                        className="steam-card-bg"
                      />
                    ) : (
                      <div className="steam-card-fallback" />
                    )}
                    <div className="steam-card-overlay" />

                    <div className="carousel-card-top">
                      <h2 className="carousel-card-title">{camp.name}</h2>

                      {isActive && camp.role === "master" && (
                        <button
                          type="button"
                          className="carousel-cover-btn"
                          disabled={uploadingCoverForId === camp.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            openCoverPicker(camp.id);
                          }}
                        >
                          {uploadingCoverForId === camp.id
                            ? "Enviando..."
                            : "Alterar capa"}
                        </button>
                      )}
                    </div>

                    <div className="carousel-card-bottom">
                      <span className="carousel-meta-system">
                        {camp.system || "Sistema livre"}
                      </span>
                      <span className="carousel-meta-role">
                        {camp.role === "master" ? "Mestre" : "Player"}
                      </span>
                      <span className="carousel-meta-stats">
                        {camp.sessionsCount}{" "}
                        {camp.sessionsCount === 1 ? "sessão" : "sessões"} |{" "}
                        {camp.playersCount}{" "}
                        {camp.playersCount === 1 ? "jogador" : "jogadores"}
                      </span>
                    </div>
                  </div>
                );
              })}

              {recentCampaigns.length > 1 && (
                <button
                  type="button"
                  className="carousel-nav-btn next"
                  onClick={nextSlide}
                  aria-label="Próxima campanha"
                >
                  ›
                </button>
              )}
            </div>
          </section>
        )}

        {/* ── TODAS AS CAMPANHAS (ORDEM DE CRIAÇÃO) ── */}
        <section>
          <div className="campaigns-list-header">
            <h2 className="campaigns-list-title">Minhas Campanhas</h2>
            <button
              type="button"
              className="btn-nova"
              onClick={() => setModalOpen(true)}
            >
              + Nova Campanha
            </button>
          </div>

          {loading ? (
            <p className="empty-sub">Carregando campanhas...</p>
          ) : campaigns.length === 0 ? (
            <p className="empty-sub">
              Você ainda não participa de nenhuma campanha. Crie a primeira ou
              aceite um convite no menu lateral!
            </p>
          ) : (
            <div className="campaigns-grid">
              {campaigns.map((camp) => (
                <Link
                  key={camp.id}
                  href={`/campanha/${camp.id}`}
                  className="campaign-grid-card"
                >
                  {camp.coverImage ? (
                    <img
                      src={camp.coverImage}
                      alt={camp.name}
                      className="steam-card-bg"
                    />
                  ) : (
                    <div className="steam-card-fallback" />
                  )}
                  <div className="steam-card-overlay" />

                  <div className="carousel-card-top">
                    <h3
                      className="carousel-card-title"
                      style={{ fontSize: "1.15rem" }}
                    >
                      {camp.name}
                    </h3>

                    {camp.role === "master" && (
                      <button
                        type="button"
                        className="carousel-cover-btn"
                        disabled={uploadingCoverForId === camp.id}
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          openCoverPicker(camp.id);
                        }}
                      >
                        {uploadingCoverForId === camp.id
                          ? "Enviando..."
                          : "Capa"}
                      </button>
                    )}
                  </div>

                  <div className="carousel-card-bottom">
                    <span className="carousel-meta-system">
                      {camp.system || "Sistema livre"}
                    </span>
                    <span className="carousel-meta-role">
                      {camp.role === "master" ? "Mestre" : "Player"} ·{" "}
                      {camp.sessionsCount}{" "}
                      {camp.sessionsCount === 1 ? "sessão" : "sessões"} |{" "}
                      {camp.playersCount}{" "}
                      {camp.playersCount === 1 ? "jogador" : "jogadores"}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Modal Criar Campanha (com upload opcional de capa) */}
      <div
        className={`modal-overlay ${modalOpen ? "active" : ""}`}
        onClick={(e) => {
          if (e.target === e.currentTarget) setModalOpen(false);
        }}
      >
        <div className="modal">
          <div className="modal-header">
            <h2 className="modal-title">Nova Campanha</h2>
            <button
              type="button"
              className="modal-close"
              onClick={() => setModalOpen(false)}
            >
              &times;
            </button>
          </div>
          <form onSubmit={handleCreateCampaign}>
            <div className="modal-body">
              <div className="field">
                <label htmlFor="camp-name">Nome da campanha</label>
                <input
                  id="camp-name"
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                />
              </div>
                <div className="field">
                  <label htmlFor="camp-system">Sistema</label>
                  <input
                    id="camp-system"
                    type="text"
                    placeholder="Ex: D&D 5e, Ordem Paranormal, Tormenta20"
                    value={newSystem}
                    onChange={(e) => setNewSystem(e.target.value)}
                  />
                </div>
                <div className="field">
            <label htmlFor="camp-cover">Imagem de capa (opcional, máx. 7 MB)</label>
            <input
              id="camp-cover"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleNewCoverChange}
            />
            {newCoverError && (
              <span
                style={{
                  display: "block",
                  marginTop: "6px",
                  fontSize: "0.82rem",
                  color: "#ff6b6b",
                }}
              >
                {newCoverError}
              </span>
            )}
            </div>
            </div>
            <div className="modal-footer">
              <button type="submit" className="btn-criar" disabled={creating}>
                {creating ? "Criando..." : "Criar"}
              </button>
              <button
                type="button"
                className="btn-cancelar"
                onClick={() => setModalOpen(false)}
              >
                Cancelar
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
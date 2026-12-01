"use client";

import { useState, useEffect, useRef, ChangeEvent, FormEvent } from "react";
import {
  CharacterSheetData,
  DEFAULT_SHEET_DATA,
  DndAbilities,
  InventoryItem,
  normalizeSheetData,
} from "@/lib/character-sheet";

export interface CharacterRecord {
  id: string;
  createdBy?: string | null;
  canEdit?: boolean;
  name: string;
  player?: string | null;
  charClass?: string | null;
  level: number;
  portraitUrl?: string | null;
  sheetData?: CharacterSheetData;
}

interface CharacterSheetModalProps {
  open: boolean;
  mode: "create" | "edit";
  initialCharacter?: CharacterRecord | null;
  onClose: () => void;
  onSaved: (character: CharacterRecord) => Promise<void> | void;
  campaignId: string;
  onDelete?: (characterId: string) => Promise<void> | void;
}

const ABILITY_LABELS: { key: keyof DndAbilities; label: string; short: string }[] = [
  { key: "str", label: "Força", short: "FOR" },
  { key: "dex", label: "Destreza", short: "DES" },
  { key: "con", label: "Constituição", short: "CON" },
  { key: "int", label: "Inteligência", short: "INT" },
  { key: "wis", label: "Sabedoria", short: "SAB" },
  { key: "cha", label: "Carisma", short: "CAR" },
];

const DND_SKILLS = [
  "Acrobacia",
  "Arcanismo",
  "Atletismo",
  "Atuação",
  "Blefar",
  "Furtividade",
  "História",
  "Intimidação",
  "Intuição",
  "Investigação",
  "Lidar com Animais",
  "Medicina",
  "Natureza",
  "Percepção",
  "Persuasão",
  "Prestidigitação",
  "Religião",
  "Sobrevivência",
];

function formatModifier(score: number): string {
  const mod = Math.floor((score - 10) / 2);
  return mod >= 0 ? `+${mod}` : `${mod}`;
}

export function CharacterSheetModal({
  open,
  mode,
  initialCharacter,
  onClose,
  onSaved,
  onDelete,
  campaignId,
}: CharacterSheetModalProps) {
  const portraitInputRef = useRef<HTMLInputElement | null>(null);

  const [subTab, setSubTab] = useState<"basico" | "atributos" | "inventario">("basico");
  const [name, setName] = useState("");
  const [player, setPlayer] = useState("");
  const [charClass, setCharClass] = useState("");
  const [level, setLevel] = useState(1);
  const [sheet, setSheet] = useState<CharacterSheetData>(DEFAULT_SHEET_DATA);

  const [portraitUrl, setPortraitUrl] = useState<string | null>(null);
  const [pendingPortraitFile, setPendingPortraitFile] = useState<File | null>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [uploadingPortrait, setUploadingPortrait] = useState(false);

  const [itemName, setItemName] = useState("");
  const [itemQty, setItemQty] = useState(1);
  const [itemWeight, setItemWeight] = useState("");
  const [itemNotes, setItemNotes] = useState("");

  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!open) return;
    setSubTab("basico");
    setErrorMsg("");
    setItemName("");
    setItemQty(1);
    setItemWeight("");
    setItemNotes("");
    setConfirmingDelete(false);
    setDeleting(false);

    if (mode === "edit" && initialCharacter) {
      setName(initialCharacter.name || "");
      setPlayer(initialCharacter.player || "");
      setCharClass(initialCharacter.charClass || "");
      setLevel(initialCharacter.level || 1);
      setPortraitUrl(initialCharacter.portraitUrl || null);
      setPendingPortraitFile(null);
      setLocalPreviewUrl(null);
      setSheet(normalizeSheetData(initialCharacter.sheetData));
    } else {
      setName("");
      setPlayer("");
      setCharClass("");
      setLevel(1);
      setPortraitUrl(null);
      setPendingPortraitFile(null);
      setLocalPreviewUrl(null);
      setSheet({
        ...DEFAULT_SHEET_DATA,
        abilities: { ...DEFAULT_SHEET_DATA.abilities },
        currency: { ...DEFAULT_SHEET_DATA.currency },
        savingThrowProficiencies: [],
        skillProficiencies: [],
        inventory: [],
      });
    }
  }, [open, mode, initialCharacter]);

  if (!open) return null;

  const readOnly = mode === "edit" && initialCharacter?.canEdit === false;
  const displayedPortrait = localPreviewUrl || portraitUrl;

  function updateAbility(key: keyof DndAbilities, val: number) {
    if (readOnly) return;
    const safe = Math.max(1, Math.min(30, Number.isFinite(val) ? Math.round(val) : 10));
    setSheet((prev) => ({
      ...prev,
      abilities: {
        ...prev.abilities,
        [key]: safe,
      },
    }));
  }

  function toggleSaveProficiency(key: keyof DndAbilities) {
    if (readOnly) return;
    setSheet((prev) => {
      const exists = prev.savingThrowProficiencies.includes(key);
      return {
        ...prev,
        savingThrowProficiencies: exists
          ? prev.savingThrowProficiencies.filter((k) => k !== key)
          : [...prev.savingThrowProficiencies, key],
      };
    });
  }

  function toggleSkillProficiency(skill: string) {
    if (readOnly) return;
    setSheet((prev) => {
      const exists = prev.skillProficiencies.includes(skill);
      return {
        ...prev,
        skillProficiencies: exists
          ? prev.skillProficiencies.filter((s) => s !== skill)
          : [...prev.skillProficiencies, skill],
      };
    });
  }

  function handleAddInventoryItem() {
    if (readOnly) return;
    const trimmed = itemName.trim();
    if (!trimmed) return;

    const newItem: InventoryItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: trimmed,
      quantity: Math.max(1, Math.round(Number(itemQty) || 1)),
      weight: itemWeight.trim() ? Math.max(0, Number(itemWeight) || 0) : undefined,
      notes: itemNotes.trim(),
    };

    setSheet((prev) => ({
      ...prev,
      inventory: [...prev.inventory, newItem],
    }));

    setItemName("");
    setItemQty(1);
    setItemWeight("");
    setItemNotes("");
  }

  function handleRemoveInventoryItem(itemId: string) {
    if (readOnly) return;
    setSheet((prev) => ({
      ...prev,
      inventory: prev.inventory.filter((it) => it.id !== itemId),
    }));
  }

  async function handlePortraitChange(e: ChangeEvent<HTMLInputElement>) {
    if (readOnly) return;
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setErrorMsg("");

    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg("A imagem do personagem deve ter até 5 MB.");
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setLocalPreviewUrl(objectUrl);

    if (mode === "edit" && initialCharacter) {
      setUploadingPortrait(true);
      try {
        const fd = new FormData();
        fd.append("file", file);

        const res = await fetch(
          `/api/campaigns/${campaignId}/characters/${initialCharacter.id}/portrait`,
          { method: "POST", body: fd }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setErrorMsg(data.error || "Erro ao enviar imagem do personagem.");
          return;
        }

        setPortraitUrl(data.portraitUrl);
        await onSaved({
          ...initialCharacter,
          portraitUrl: data.portraitUrl,
        });
      } finally {
        setUploadingPortrait(false);
      }
    } else {
      setPendingPortraitFile(file);
    }
  }

  async function handleDeleteClick() {
    if (!initialCharacter || !onDelete || readOnly) return;

    if (!confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }

    setDeleting(true);
    setErrorMsg("");
    try {
      await onDelete(initialCharacter.id);
      onClose();
    } catch {
      setErrorMsg("Erro ao excluir o personagem.");
      setDeleting(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (readOnly) {
      onClose();
      return;
    }

    if (!name.trim()) {
      setErrorMsg("O nome do personagem é obrigatório.");
      setSubTab("basico");
      return;
    }

    setSaving(true);
    setErrorMsg("");

    try {
      const url =
        mode === "edit" && initialCharacter
          ? `/api/campaigns/${campaignId}/characters/${initialCharacter.id}`
          : `/api/campaigns/${campaignId}/characters`;

      const method = mode === "edit" ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          player: player.trim(),
          charClass: charClass.trim(),
          level: Number(level) || 1,
          sheetData: sheet,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || "Não foi possível salvar a ficha.");
        return;
      }

      let savedChar: CharacterRecord = data.character;

      if (mode === "create" && savedChar?.id && pendingPortraitFile) {
        const fd = new FormData();
        fd.append("file", pendingPortraitFile);

        const upRes = await fetch(
          `/api/campaigns/${campaignId}/characters/${savedChar.id}/portrait`,
          { method: "POST", body: fd }
        );
        if (upRes.ok) {
          const upData = await upRes.json();
          savedChar = { ...savedChar, portraitUrl: upData.portraitUrl };
        }
      }

      await onSaved(savedChar);
      onClose();
    } catch {
      setErrorMsg("Erro de conexão ao salvar o personagem.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="modal-overlay active"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <style>{`
        .sheet-no-scrollbar {
          scrollbar-width: none;
          -ms-overflow-style: none;
        }
        .sheet-no-scrollbar::-webkit-scrollbar {
          display: none;
        }
      `}</style>

      <div
        className="modal sheet-no-scrollbar"
        style={{
          maxWidth: "920px",
          width: "95vw",
          maxHeight: "92vh",
          overflowY: "auto",
        }}
      >
        <div className="modal-header">
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <h2 className="modal-title">
              {mode === "edit" ? `Ficha de ${name || "Personagem"}` : "Novo Personagem (D&D)"}
            </h2>
            {readOnly && (
              <span
                style={{
                  fontSize: "0.75rem",
                  fontWeight: 600,
                  padding: "3px 10px",
                  borderRadius: "999px",
                  background: "rgba(255, 255, 255, 0.08)",
                  color: "#bbb",
                  border: "1px solid rgba(255, 255, 255, 0.16)",
                }}
              >
                Somente visualização
              </span>
            )}
          </div>
          <button type="button" className="modal-close" onClick={onClose}>
            &times;
          </button>
        </div>

        <input
          ref={portraitInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          style={{ display: "none" }}
          onChange={handlePortraitChange}
        />

        <form onSubmit={handleSubmit}>
          <div
            className="modal-body"
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
              gap: "20px",
              alignItems: "stretch",
            }}
          >
            {/* Coluna esquerda: retrato com altura contida para não esticar ao trocar de aba */}
<button
  type="button"
  onClick={() => {
    if (!readOnly) portraitInputRef.current?.click();
  }}
  disabled={uploadingPortrait || readOnly}
  title={
    readOnly
      ? "Arte do personagem"
      : "Clique para enviar ou alterar a imagem do personagem"
  }
  style={{
    position: "relative",
    width: "100%",
    height: "580px",
    maxWidth: "280px",
    alignSelf: "start",
    justifySelf: "center",
    borderRadius: "14px",
    border: readOnly
      ? "1px solid rgba(255, 255, 255, 0.12)"
      : "1px dashed rgba(245, 166, 35, 0.45)",
    background: "#131318",
    overflow: "hidden",
    cursor: readOnly ? "default" : "pointer",
    padding: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "column",
    gap: "8px",
    color: "#d1c4e9",
  }}
>
  {displayedPortrait ? (
    <>
      <img
        src={displayedPortrait}
        alt={name || "Arte do personagem"}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          objectPosition: "top center",
          display: "block",
        }}
      />
      {!readOnly && (
        <div
          style={{
            position: "absolute",
            inset: "auto 0 0 0",
            padding: "10px 8px",
            background: "linear-gradient(transparent, rgba(10,10,14,0.88))",
            color: "#F5A623",
            fontSize: "0.78rem",
            fontWeight: 600,
            textAlign: "center",
          }}
        >
          {uploadingPortrait ? "Enviando..." : "Clique para trocar arte"}
        </div>
      )}
    </>
  ) : (
    <div style={{ padding: "16px", textAlign: "center" }}>
      {!readOnly && (
        <div style={{ fontSize: "1.6rem", color: "#F5A623", marginBottom: "6px" }}>
          +
        </div>
      )}
      <div style={{ fontSize: "0.85rem", fontWeight: 600, color: "#fff" }}>
        Arte do personagem
      </div>
      <div style={{ fontSize: "0.75rem", color: "#999", marginTop: "4px" }}>
        {readOnly
          ? "Nenhuma imagem enviada"
          : "Clique para enviar imagem (corpo inteiro)"}
      </div>
    </div>
  )}
</button>
            {/* Coluna direita: sub-abas e conteúdo com altura travada na aba Básico & Combate */}
            <div style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: "14px" }}>
              <div
                style={{
                  display: "flex",
                  gap: "8px",
                  borderBottom: "1px solid rgba(255,255,255,0.08)",
                  paddingBottom: "8px",
                  flexWrap: "wrap",
                }}
              >
                {(
                  [
                    ["basico", "Básico & Combate"],
                    ["atributos", "Atributos & Perícias"],
                    ["inventario", `Inventário (${sheet.inventory.length})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSubTab(key)}
                    style={{
                      padding: "7px 13px",
                      borderRadius: "8px",
                      border: "none",
                      cursor: "pointer",
                      fontSize: "0.84rem",
                      fontWeight: 600,
                      background: subTab === key ? "#7c4dff" : "rgba(255,255,255,0.05)",
                      color: subTab === key ? "#fff" : "#aaa",
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {errorMsg && (
                <p style={{ color: "#ff6b6b", fontSize: "0.85rem", margin: 0 }}>{errorMsg}</p>
              )}

              <fieldset
                disabled={readOnly}
                style={{
                  border: "none",
                  padding: 0,
                  margin: 0,
                  display: "grid",
                }}
              >
                {/* Camada base: define a altura exata da sub-aba Básico & Combate */}
                <div
                  style={{
                    gridArea: "1 / 1",
                    display: "flex",
                    flexDirection: "column",
                    gap: "14px",
                    visibility: subTab === "basico" ? "visible" : "hidden",
                    pointerEvents: subTab === "basico" ? "auto" : "none",
                  }}
                >
                  <div
                    className="form-grid"
                    style={{ gridTemplateColumns: "repeat(auto-fit, minmax(165px, 1fr))" }}
                  >
                    <div className="field">
                      <label>Nome do personagem *</label>
                      <input
                        type="text"
                        required={subTab === "basico"}
                        placeholder="Ex: Thorin"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label>Jogador</label>
                      <input
                        type="text"
                        placeholder="Nome do player"
                        value={player}
                        onChange={(e) => setPlayer(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label>Classe</label>
                      <input
                        type="text"
                        placeholder="Ex: Guerreiro, Mago"
                        value={charClass}
                        onChange={(e) => setCharClass(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label>Nível</label>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={level}
                        onChange={(e) => setLevel(Number(e.target.value) || 1)}
                      />
                    </div>
                    <div className="field">
                      <label>Raça / Espécie</label>
                      <input
                        type="text"
                        placeholder="Ex: Anão da Montanha"
                        value={sheet.race}
                        onChange={(e) => setSheet((p) => ({ ...p, race: e.target.value }))}
                      />
                    </div>
                    <div className="field">
                      <label>Antecedente</label>
                      <input
                        type="text"
                        placeholder="Ex: Soldado, Sábio"
                        value={sheet.background}
                        onChange={(e) => setSheet((p) => ({ ...p, background: e.target.value }))}
                      />
                    </div>
                    <div className="field">
                      <label>Alinhamento</label>
                      <input
                        type="text"
                        placeholder="Ex: Caótico Bom"
                        value={sheet.alignment}
                        onChange={(e) => setSheet((p) => ({ ...p, alignment: e.target.value }))}
                      />
                    </div>
                    <div className="field">
                      <label>XP</label>
                      <input
                        type="number"
                        min={0}
                        value={sheet.experiencePoints}
                        onChange={(e) =>
                          setSheet((p) => ({
                            ...p,
                            experiencePoints: Number(e.target.value) || 0,
                          }))
                        }
                      />
                    </div>
                  </div>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))",
                      gap: "10px",
                      paddingTop: "4px",
                    }}
                  >
                    <div className="field">
                      <label>CA</label>
                      <input
                        type="number"
                        value={sheet.armorClass}
                        onChange={(e) =>
                          setSheet((p) => ({ ...p, armorClass: Number(e.target.value) || 10 }))
                        }
                      />
                    </div>
                    <div className="field">
                      <label>Iniciativa</label>
                      <input
                        type="number"
                        value={sheet.initiative}
                        onChange={(e) =>
                          setSheet((p) => ({ ...p, initiative: Number(e.target.value) || 0 }))
                        }
                      />
                    </div>
                    <div className="field">
                      <label>Deslocamento</label>
                      <input
                        type="text"
                        value={sheet.speed}
                        onChange={(e) => setSheet((p) => ({ ...p, speed: e.target.value }))}
                      />
                    </div>
                    <div className="field">
                      <label>PV Atual</label>
                      <input
                        type="number"
                        value={sheet.currentHp}
                        onChange={(e) =>
                          setSheet((p) => ({ ...p, currentHp: Number(e.target.value) || 0 }))
                        }
                      />
                    </div>
                    <div className="field">
                      <label>PV Máximo</label>
                      <input
                        type="number"
                        min={1}
                        value={sheet.maxHp}
                        onChange={(e) =>
                          setSheet((p) => ({ ...p, maxHp: Number(e.target.value) || 1 }))
                        }
                      />
                    </div>
                    <div className="field">
                      <label>PV Temp.</label>
                      <input
                        type="number"
                        min={0}
                        value={sheet.tempHp}
                        onChange={(e) =>
                          setSheet((p) => ({ ...p, tempHp: Number(e.target.value) || 0 }))
                        }
                      />
                    </div>
                    <div className="field">
                      <label>Dados de Vida</label>
                      <input
                        type="text"
                        placeholder="Ex: 3d10"
                        value={sheet.hitDice}
                        onChange={(e) => setSheet((p) => ({ ...p, hitDice: e.target.value }))}
                      />
                    </div>
                    <div className="field">
                      <label>Bônus Prof.</label>
                      <input
                        type="number"
                        min={1}
                        max={12}
                        value={sheet.proficiencyBonus}
                        onChange={(e) =>
                          setSheet((p) => ({
                            ...p,
                            proficiencyBonus: Number(e.target.value) || 2,
                          }))
                        }
                      />
                    </div>
                  </div>
                </div>

                {/* ── SUB-ABA 2: ATRIBUTOS & PERÍCIAS ── */}
                {subTab === "atributos" && (
                  <div
                    className="sheet-no-scrollbar"
                    style={{
                      gridArea: "1 / 1",
                      height: "100%",
                      overflowY: "auto",
                      display: "flex",
                      flexDirection: "column",
                      gap: "14px",
                    }}
                  >
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(95px, 1fr))",
                        gap: "10px",
                      }}
                    >
                      {ABILITY_LABELS.map((ab) => {
                        const score = sheet.abilities[ab.key];
                        return (
                          <div
                            key={ab.key}
                            style={{
                              background: "#16161a",
                              border: "1px solid #2e2e36",
                              borderRadius: "12px",
                              padding: "10px",
                              textAlign: "center",
                            }}
                          >
                            <div style={{ fontSize: "0.78rem", fontWeight: 700, color: "#F5A623" }}>
                              {ab.short}
                            </div>
                            <div style={{ fontSize: "0.72rem", color: "#aaa", marginBottom: "6px" }}>
                              {ab.label}
                            </div>
                            <input
                              type="number"
                              min={1}
                              max={30}
                              value={score}
                              onChange={(e) => updateAbility(ab.key, Number(e.target.value))}
                              style={{
                                width: "100%",
                                textAlign: "center",
                                fontWeight: 700,
                                fontSize: "1rem",
                              }}
                            />
                            <div
                              style={{
                                marginTop: "6px",
                                fontSize: "0.85rem",
                                fontWeight: 700,
                                color: "#d1c4e9",
                              }}
                            >
                              Mod: {formatModifier(score)}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="field">
                      <label>Salvaguardas com Proficiência</label>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "4px" }}>
                        {ABILITY_LABELS.map((ab) => {
                          const active = sheet.savingThrowProficiencies.includes(ab.key);
                          return (
                            <button
                              key={ab.key}
                              type="button"
                              onClick={() => toggleSaveProficiency(ab.key)}
                              style={{
                                padding: "5px 10px",
                                borderRadius: "999px",
                                border: "1px solid #3a3a44",
                                fontSize: "0.78rem",
                                cursor: readOnly ? "default" : "pointer",
                                background: active ? "rgba(245, 166, 35, 0.2)" : "#16161a",
                                color: active ? "#F5A623" : "#bbb",
                                fontWeight: active ? 700 : 500,
                              }}
                            >
                              {ab.short}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="field">
                      <label>Perícias Proficientes</label>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginTop: "4px" }}>
                        {DND_SKILLS.map((skill) => {
                          const active = sheet.skillProficiencies.includes(skill);
                          return (
                            <button
                              key={skill}
                              type="button"
                              onClick={() => toggleSkillProficiency(skill)}
                              style={{
                                padding: "4px 10px",
                                borderRadius: "999px",
                                border: "1px solid #333",
                                fontSize: "0.76rem",
                                cursor: readOnly ? "default" : "pointer",
                                background: active ? "#7c4dff" : "#16161a",
                                color: active ? "#fff" : "#aaa",
                              }}
                            >
                              {skill}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="field">
                      <label>Idiomas e Proficiências</label>
                      <textarea
                        rows={2}
                        placeholder="Ex: Comum, Élfico, Armaduras médias, Escudos..."
                        value={sheet.languagesAndProficiencies}
                        onChange={(e) =>
                          setSheet((p) => ({ ...p, languagesAndProficiencies: e.target.value }))
                        }
                      />
                    </div>

                    <div className="field">
                      <label>Traços, Habilidades e Magias</label>
                      <textarea
                        rows={3}
                        placeholder="Habilidades de classe, traços raciais, truques e magias..."
                        value={sheet.featuresAndTraits}
                        onChange={(e) =>
                          setSheet((p) => ({ ...p, featuresAndTraits: e.target.value }))
                        }
                      />
                    </div>
                  </div>
                )}

                {/* ── SUB-ABA 3: INVENTÁRIO & NOTAS ── */}
                {subTab === "inventario" && (
                  <div
                    className="sheet-no-scrollbar"
                    style={{
                      gridArea: "1 / 1",
                      height: "100%",
                      overflowY: "auto",
                      display: "flex",
                      flexDirection: "column",
                      gap: "14px",
                    }}
                  >
                    <div className="field">
                      <label>Moedas</label>
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(5, 1fr)",
                          gap: "8px",
                        }}
                      >
                        {(
                          [
                            ["cp", "PC"],
                            ["sp", "PP"],
                            ["ep", "PE"],
                            ["gp", "PO"],
                            ["pp", "PL"],
                          ] as const
                        ).map(([coinKey, coinLabel]) => (
                          <div key={coinKey} style={{ textAlign: "center" }}>
                            <div
                              style={{ fontSize: "0.75rem", color: "#F5A623", marginBottom: "4px" }}
                            >
                              {coinLabel}
                            </div>
                            <input
                              type="number"
                              min={0}
                              value={sheet.currency[coinKey]}
                              onChange={(e) =>
                                setSheet((prev) => ({
                                  ...prev,
                                  currency: {
                                    ...prev.currency,
                                    [coinKey]: Math.max(0, Number(e.target.value) || 0),
                                  },
                                }))
                              }
                              style={{ width: "100%", textAlign: "center" }}
                            />
                          </div>
                        ))}
                      </div>
                    </div>

                    {!readOnly && (
                      <div
                        style={{
                          background: "#16161a",
                          border: "1px solid #2e2e36",
                          borderRadius: "12px",
                          padding: "12px",
                        }}
                      >
                        <div
                          style={{
                            fontWeight: 600,
                            fontSize: "0.88rem",
                            marginBottom: "8px",
                            color: "#fff",
                          }}
                        >
                          Adicionar item ao inventário
                        </div>
                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns: "2fr 80px 90px",
                            gap: "8px",
                            marginBottom: "8px",
                          }}
                        >
                          <input
                            type="text"
                            placeholder="Nome do item (ex: Poção de Cura)"
                            value={itemName}
                            onChange={(e) => setItemName(e.target.value)}
                          />
                          <input
                            type="number"
                            min={1}
                            placeholder="Qtd"
                            value={itemQty}
                            onChange={(e) => setItemQty(Number(e.target.value) || 1)}
                          />
                          <input
                            type="number"
                            step="0.1"
                            min={0}
                            placeholder="Peso (kg)"
                            value={itemWeight}
                            onChange={(e) => setItemWeight(e.target.value)}
                          />
                        </div>
                        <div style={{ display: "flex", gap: "8px" }}>
                          <input
                            type="text"
                            placeholder="Observação / efeito do item (opcional)"
                            value={itemNotes}
                            onChange={(e) => setItemNotes(e.target.value)}
                            style={{ flex: 1 }}
                          />
                          <button
                            type="button"
                            className="btn-add"
                            style={{ marginTop: 0 }}
                            onClick={handleAddInventoryItem}
                          >
                            + Item
                          </button>
                        </div>
                      </div>
                    )}

                    {sheet.inventory.length === 0 ? (
                      <p style={{ fontSize: "0.85rem", color: "#999", margin: 0 }}>
                        Nenhum item no inventário ainda.
                      </p>
                    ) : (
                      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                        {sheet.inventory.map((item) => (
                          <div
                            key={item.id}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: "12px",
                              padding: "10px 12px",
                              borderRadius: "10px",
                              background: "#16161a",
                              border: "1px solid #2c2c34",
                            }}
                          >
                            <div>
                              <div style={{ fontWeight: 600, color: "#fff", fontSize: "0.9rem" }}>
                                {item.name}{" "}
                                <span style={{ color: "#F5A623", fontWeight: 700 }}>
                                  ×{item.quantity}
                                </span>
                                {item.weight !== undefined && (
                                  <span
                                    style={{ color: "#999", fontSize: "0.78rem", marginLeft: "8px" }}
                                  >
                                    ({item.weight} kg)
                                  </span>
                                )}
                              </div>
                              {item.notes && (
                                <div style={{ fontSize: "0.8rem", color: "#bbb", marginTop: "2px" }}>
                                  {item.notes}
                                </div>
                              )}
                            </div>
                            {!readOnly && (
                              <button
                                type="button"
                                onClick={() => handleRemoveInventoryItem(item.id)}
                                style={{
                                  background: "rgba(255,107,107,0.14)",
                                  border: "1px solid rgba(255,107,107,0.4)",
                                  color: "#ff6b6b",
                                  borderRadius: "6px",
                                  padding: "4px 10px",
                                  fontSize: "0.78rem",
                                  cursor: "pointer",
                                }}
                              >
                                Remover
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="field">
                      <label>Notas adicionais do personagem</label>
                      <textarea
                        rows={2}
                        placeholder="História, vínculos, defeitos ou anotações gerais..."
                        value={sheet.notes}
                        onChange={(e) => setSheet((p) => ({ ...p, notes: e.target.value }))}
                      />
                    </div>
                  </div>
                )}
              </fieldset>
            </div>
          </div>

          <div className="modal-footer" style={{ flexWrap: "wrap", gap: "10px" }}>
            {mode === "edit" && !readOnly && initialCharacter && onDelete && (
              <div style={{ marginRight: "auto", display: "flex", alignItems: "center", gap: "8px" }}>
                <button
                  type="button"
                  disabled={saving || deleting}
                  onClick={handleDeleteClick}
                  style={{
                    padding: "9px 14px",
                    borderRadius: "8px",
                    border: "1px solid rgba(255, 107, 107, 0.5)",
                    background: confirmingDelete ? "#e53935" : "rgba(255, 107, 107, 0.12)",
                    color: confirmingDelete ? "#fff" : "#ff6b6b",
                    fontWeight: 600,
                    fontSize: "0.85rem",
                    cursor: "pointer",
                  }}
                >
                  {deleting
                    ? "Excluindo..."
                    : confirmingDelete
                      ? "Confirmar exclusão"
                      : "Excluir personagem"}
                </button>

                {confirmingDelete && !deleting && (
                  <button
                    type="button"
                    onClick={() => setConfirmingDelete(false)}
                    style={{
                      padding: "8px 10px",
                      borderRadius: "8px",
                      border: "1px solid #444",
                      background: "transparent",
                      color: "#ccc",
                      fontSize: "0.82rem",
                      cursor: "pointer",
                    }}
                  >
                    Voltar
                  </button>
                )}
              </div>
            )}

            {!readOnly && (
              <button type="submit" className="btn-criar" disabled={saving || deleting}>
                {saving ? "Salvando..." : mode === "edit" ? "Salvar ficha" : "Criar personagem"}
              </button>
            )}
            <button type="button" className="btn-cancelar" onClick={onClose} disabled={deleting}>
              {readOnly ? "Fechar" : "Cancelar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
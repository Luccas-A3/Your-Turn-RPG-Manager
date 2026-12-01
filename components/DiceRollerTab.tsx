"use client";

import { useState, FormEvent } from "react";

type DieSides = 4 | 6 | 8 | 10 | 12 | 20 | 100;

interface DieConfig {
  sides: DieSides;
  label: string;
  hint: string;
}

interface SingleDieResult {
  sides: DieSides;
  value: number;
}

interface RollHistoryEntry {
  id: string;
  formula: string;
  modifier: number;
  diceResults: SingleDieResult[];
  total: number;
  timestamp: string;
}

const DICE_LIST: DieConfig[] = [
  { sides: 4, label: "d4", hint: "Tetraedro" },
  { sides: 6, label: "d6", hint: "Cubo" },
  { sides: 8, label: "d8", hint: "Octaedro" },
  { sides: 10, label: "d10", hint: "Decaedro" },
  { sides: 12, label: "d12", hint: "Dodecaedro" },
  { sides: 20, label: "d20", hint: "Icosaedro" },
  { sides: 100, label: "d100", hint: "Percentual" },
];

const INITIAL_COUNTS: Record<DieSides, number> = {
  4: 0,
  6: 0,
  8: 0,
  10: 0,
  12: 0,
  20: 1,
  100: 0,
};

function DieIcon({ sides }: { sides: DieSides }) {
  switch (sides) {
    case 4:
      return (
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
          <polygon points="12 3 21 19 3 19" />
          <line x1="12" y1="3" x2="12" y2="19" strokeDasharray="2 2" />
        </svg>
      );
    case 6:
      return (
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
          <rect x="4" y="4" width="16" height="16" rx="3" />
          <circle cx="9" cy="9" r="1.2" fill="currentColor" />
          <circle cx="15" cy="15" r="1.2" fill="currentColor" />
          <circle cx="12" cy="12" r="1.2" fill="currentColor" />
        </svg>
      );
    case 8:
      return (
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
          <polygon points="12 2 21 12 12 22 3 12" />
          <line x1="3" y1="12" x2="21" y2="12" />
        </svg>
      );
    case 10:
      return (
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
          <polygon points="12 2 20 9 16 21 8 21 4 9" />
          <polyline points="4 9 12 14 20 9" />
          <line x1="12" y1="14" x2="12" y2="21" />
        </svg>
      );
    case 12:
      return (
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
          <polygon points="12 2 20.5 7 20.5 17 12 22 3.5 17 3.5 7" />
          <polygon points="12 7 16.5 10.5 14.8 16 9.2 16 7.5 10.5" />
        </svg>
      );
    case 20:
      return (
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
          <polygon points="12 2 21 7 21 17 12 22 3 17 3 7" />
          <polygon points="12 6.5 16.8 15 7.2 15" />
        </svg>
      );
    case 100:
      return (
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
          <circle cx="12" cy="12" r="9" />
          <text
            x="12"
            y="14.5"
            textAnchor="middle"
            fontSize="7"
            fontWeight="700"
            fill="currentColor"
            stroke="none"
          >
            %
          </text>
        </svg>
      );
  }
}

function rollSingleDie(sides: DieSides): number {
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    const maxUnbiased = Math.floor(0xffffffff / sides) * sides;
    const buf = new Uint32Array(1);
    let r = 0;
    do {
      crypto.getRandomValues(buf);
      r = buf[0];
    } while (r >= maxUnbiased);
    return (r % sides) + 1;
  }
  return Math.floor(Math.random() * sides) + 1;
}

export function DiceRollerTab() {
  const [counts, setCounts] = useState<Record<DieSides, number>>(INITIAL_COUNTS);
  const [modifier, setModifier] = useState<number>(0);
  const [history, setHistory] = useState<RollHistoryEntry[]>([]);

  function setDieCount(sides: DieSides, next: number) {
    const safe = Math.max(0, Math.min(20, Number.isFinite(next) ? Math.round(next) : 0));
    setCounts((prev) => ({ ...prev, [sides]: safe }));
  }

  function executeRoll(customCounts: Record<DieSides, number>, mod: number) {
    const activeDice = DICE_LIST.filter((d) => customCounts[d.sides] > 0);
    if (activeDice.length === 0) return;

    const results: SingleDieResult[] = [];
    const formulaParts: string[] = [];

    for (const d of activeDice) {
      const qty = customCounts[d.sides];
      formulaParts.push(`${qty}d${d.sides}`);
      for (let i = 0; i < qty; i++) {
        results.push({ sides: d.sides, value: rollSingleDie(d.sides) });
      }
    }

    const diceSum = results.reduce((acc, item) => acc + item.value, 0);
    const total = diceSum + mod;
    const modSuffix = mod > 0 ? ` + ${mod}` : mod < 0 ? ` - ${Math.abs(mod)}` : "";

    const entry: RollHistoryEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      formula: `${formulaParts.join(" + ")}${modSuffix}`,
      modifier: mod,
      diceResults: results,
      total,
      timestamp: new Date().toLocaleTimeString("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }),
    };

    setHistory((prev) => [entry, ...prev].slice(0, 30));
  }

  function handleFormRoll(e: FormEvent) {
    e.preventDefault();
    executeRoll(counts, Number(modifier) || 0);
  }

function handleQuickPreset(preset: Partial<Record<DieSides, number>>, mod = 0) {
  const nextCounts: Record<DieSides, number> = {
    4: preset[4] ?? 0,
    6: preset[6] ?? 0,
    8: preset[8] ?? 0,
    10: preset[10] ?? 0,
    12: preset[12] ?? 0,
    20: preset[20] ?? 0,
    100: preset[100] ?? 0,
  };
  setCounts(nextCounts);
  setModifier(mod);
  executeRoll(nextCounts, mod);
    }

  function clearSelection() {
    setCounts({
      4: 0,
      6: 0,
      8: 0,
      10: 0,
      12: 0,
      20: 0,
      100: 0,
    });
    setModifier(0);
  }

  const totalSelectedDice = Object.values(counts).reduce((a, b) => a + b, 0);
  const latestRoll = history[0] ?? null;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
      <form className="section-card" onSubmit={handleFormRoll}>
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
            Simulador de Dados
          </h2>

          {/* Atalhos rápidos */}
          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => handleQuickPreset({ 20: 1 }, 0)}
              style={{
                padding: "5px 10px",
                borderRadius: "8px",
                border: "1px solid #333",
                background: "#16161c",
                color: "#F5A623",
                fontSize: "0.78rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              1d20
            </button>
            <button
              type="button"
              onClick={() => handleQuickPreset({ 20: 2 }, 0)}
              style={{
                padding: "5px 10px",
                borderRadius: "8px",
                border: "1px solid #333",
                background: "#16161c",
                color: "#d1c4e9",
                fontSize: "0.78rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              2d20 (Vant./Desv.)
            </button>
            <button
              type="button"
              onClick={() => handleQuickPreset({ 6: 4 }, 0)}
              style={{
                padding: "5px 10px",
                borderRadius: "8px",
                border: "1px solid #333",
                background: "#16161c",
                color: "#d1c4e9",
                fontSize: "0.78rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              4d6
            </button>
            <button
              type="button"
              onClick={() => handleQuickPreset({ 100: 1 }, 0)}
              style={{
                padding: "5px 10px",
                borderRadius: "8px",
                border: "1px solid #333",
                background: "#16161c",
                color: "#d1c4e9",
                fontSize: "0.78rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              1d100
            </button>
          </div>
        </div>

        {/* Grade de todos os dados com ícones */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(115px, 1fr))",
            gap: "10px",
            marginBottom: "16px",
          }}
        >
          {DICE_LIST.map((die) => {
            const qty = counts[die.sides];
            const active = qty > 0;
            return (
              <div
                key={die.sides}
                style={{
                  background: active ? "rgba(124, 77, 255, 0.12)" : "#14141a",
                  border: active
                    ? "1px solid rgba(124, 77, 255, 0.65)"
                    : "1px solid #2b2b36",
                  borderRadius: "12px",
                  padding: "12px 8px",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <div style={{ color: active ? "#F5A623" : "#b39ddb" }}>
                  <DieIcon sides={die.sides} />
                </div>
                <div style={{ fontWeight: 700, fontSize: "0.95rem", color: "#fff" }}>
                  {die.label}
                </div>
                <div style={{ fontSize: "0.7rem", color: "#999" }}>{die.hint}</div>

                <div style={{ display: "flex", alignItems: "center", gap: "6px", marginTop: "4px" }}>
                  <button
                    type="button"
                    onClick={() => setDieCount(die.sides, qty - 1)}
                    style={{
                      width: "26px",
                      height: "26px",
                      borderRadius: "6px",
                      border: "1px solid #3a3a48",
                      background: "#1c1c24",
                      color: "#fff",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={qty}
                    onChange={(e) => setDieCount(die.sides, Number(e.target.value))}
                    style={{
                      width: "44px",
                      textAlign: "center",
                      padding: "4px",
                      fontWeight: 700,
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setDieCount(die.sides, qty + 1)}
                    style={{
                      width: "26px",
                      height: "26px",
                      borderRadius: "6px",
                      border: "1px solid #3a3a48",
                      background: "#1c1c24",
                      color: "#fff",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    +
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Modificador + Ações de rolagem */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            flexWrap: "wrap",
          }}
        >
          <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "0.88rem", color: "#ddd" }}>
            Modificador:
            <input
              type="number"
              min={-99}
              max={99}
              value={modifier}
              onChange={(e) => setModifier(Number(e.target.value) || 0)}
              style={{ width: "76px", textAlign: "center", fontWeight: 700 }}
            />
          </label>

          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={clearSelection}
              style={{
                padding: "9px 14px",
                borderRadius: "8px",
                border: "1px solid #3a3a46",
                background: "transparent",
                color: "#bbb",
                fontWeight: 600,
                fontSize: "0.85rem",
                cursor: "pointer",
              }}
            >
              Limpar seleção
            </button>
            <button
              type="submit"
              className="btn-add"
              disabled={totalSelectedDice === 0}
              style={{ marginTop: 0 }}
            >
              Rolar {totalSelectedDice > 0 ? `(${totalSelectedDice} dado${totalSelectedDice > 1 ? "s" : ""})` : ""}
            </button>
          </div>
        </div>
      </form>

      {/* Destaque da última rolagem */}
      {latestRoll && (
        <div
          className="section-card"
          style={{
            borderColor: "rgba(245, 166, 35, 0.45)",
            background: "linear-gradient(135deg, rgba(245, 166, 35, 0.08), rgba(124, 77, 255, 0.08))",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "16px",
              flexWrap: "wrap",
            }}
          >
            <div>
              <div style={{ fontSize: "0.78rem", color: "#F5A623", fontWeight: 700 }}>
                ÚLTIMA ROLAGEM · {latestRoll.formula}
              </div>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "8px" }}>
                {latestRoll.diceResults.map((r, idx) => (
                  <span
                    key={`${latestRoll.id}-${idx}`}
                    style={{
                      padding: "4px 10px",
                      borderRadius: "8px",
                      background: "#16161d",
                      border: "1px solid #323242",
                      fontSize: "0.84rem",
                      color: "#fff",
                      fontWeight: 600,
                    }}
                  >
                    d{r.sides}: <strong style={{ color: "#F5A623" }}>{r.value}</strong>
                  </span>
                ))}
              </div>
            </div>

            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: "0.75rem", color: "#aaa" }}>TOTAL</div>
              <div style={{ fontSize: "2rem", fontWeight: 800, color: "#fff", lineHeight: 1.1 }}>
                {latestRoll.total}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Histórico */}
      <div className="section-card">
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: "12px",
          }}
        >
          <h3 className="section-title" style={{ marginBottom: 0 }}>
            Histórico de Rolagens
          </h3>
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => setHistory([])}
              style={{
                background: "transparent",
                border: "none",
                color: "#aaa",
                fontSize: "0.8rem",
                cursor: "pointer",
                textDecoration: "underline",
              }}
            >
              Limpar histórico
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--text-muted)" }}>
            Nenhuma rolagem feita nesta sessão ainda.
          </p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {history.map((item) => (
              <div
                key={item.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "12px",
                  padding: "10px 12px",
                  borderRadius: "10px",
                  background: "#14141a",
                  border: "1px solid #282834",
                  flexWrap: "wrap",
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: "0.88rem", fontWeight: 700, color: "#fff" }}>
                    {item.formula}{" "}
                    <span style={{ fontSize: "0.75rem", color: "#888", fontWeight: 400 }}>
                      · {item.timestamp}
                    </span>
                  </div>
                  <div style={{ fontSize: "0.78rem", color: "#bbb", marginTop: "2px" }}>
                    Dados: [{item.diceResults.map((d) => `d${d.sides}:${d.value}`).join(", ")}]
                  </div>
                </div>
                <div
                  style={{
                    fontSize: "1.15rem",
                    fontWeight: 800,
                    color: "#F5A623",
                  }}
                >
                  = {item.total}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
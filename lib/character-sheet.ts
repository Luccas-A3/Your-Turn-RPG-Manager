export interface InventoryItem {
  id: string;
  name: string;
  quantity: number;
  weight?: number;
  notes?: string;
}

export interface DndAbilities {
  str: number;
  dex: number;
  con: number;
  int: number;
  wis: number;
  cha: number;
}

export interface DndCurrency {
  cp: number; // PC
  sp: number; // PP
  ep: number; // PE
  gp: number; // PO
  pp: number; // PL
}

export interface CharacterSheetData {
  race: string;
  background: string;
  alignment: string;
  experiencePoints: number;
  armorClass: number;
  initiative: number;
  speed: string;
  maxHp: number;
  currentHp: number;
  tempHp: number;
  hitDice: string;
  proficiencyBonus: number;
  abilities: DndAbilities;
  savingThrowProficiencies: (keyof DndAbilities)[];
  skillProficiencies: string[];
  languagesAndProficiencies: string;
  featuresAndTraits: string;
  notes: string;
  currency: DndCurrency;
  inventory: InventoryItem[];
}

export const DEFAULT_SHEET_DATA: CharacterSheetData = {
  race: "",
  background: "",
  alignment: "",
  experiencePoints: 0,
  armorClass: 10,
  initiative: 0,
  speed: "9m",
  maxHp: 10,
  currentHp: 10,
  tempHp: 0,
  hitDice: "1d8",
  proficiencyBonus: 2,
  abilities: {
    str: 10,
    dex: 10,
    con: 10,
    int: 10,
    wis: 10,
    cha: 10,
  },
  savingThrowProficiencies: [],
  skillProficiencies: [],
  languagesAndProficiencies: "",
  featuresAndTraits: "",
  notes: "",
  currency: {
    cp: 0,
    sp: 0,
    ep: 0,
    gp: 0,
    pp: 0,
  },
  inventory: [],
};

function clampInt(value: unknown, fallback: number, min = -99, max = 999999): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

export function normalizeSheetData(raw: unknown): CharacterSheetData {
  const src = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const rawAbilities = (
    src.abilities && typeof src.abilities === "object" ? src.abilities : {}
  ) as Record<string, unknown>;
  const rawCurrency = (
    src.currency && typeof src.currency === "object" ? src.currency : {}
  ) as Record<string, unknown>;

  const rawInventory = Array.isArray(src.inventory) ? src.inventory : [];
  const inventory: InventoryItem[] = rawInventory
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item, index) => ({
      id: String(item.id || `item-${index}-${Date.now()}`),
      name: String(item.name ?? "").trim(),
      quantity: clampInt(item.quantity, 1, 1, 99999),
      weight:
        item.weight !== undefined && item.weight !== null && item.weight !== ""
          ? Math.max(0, Number(item.weight) || 0)
          : undefined,
      notes: item.notes ? String(item.notes).trim() : "",
    }))
    .filter((item) => item.name.length > 0);

  const validAbilityKeys: (keyof DndAbilities)[] = [
    "str",
    "dex",
    "con",
    "int",
    "wis",
    "cha",
  ];

  const savingThrowProficiencies = Array.isArray(src.savingThrowProficiencies)
    ? src.savingThrowProficiencies.filter((k): k is keyof DndAbilities =>
        validAbilityKeys.includes(k as keyof DndAbilities)
      )
    : [];

  const skillProficiencies = Array.isArray(src.skillProficiencies)
    ? src.skillProficiencies.map((s) => String(s).trim()).filter(Boolean)
    : [];

  return {
    race: String(src.race ?? "").trim(),
    background: String(src.background ?? "").trim(),
    alignment: String(src.alignment ?? "").trim(),
    experiencePoints: clampInt(src.experiencePoints, 0, 0, 9999999),
    armorClass: clampInt(src.armorClass, 10, 0, 99),
    initiative: clampInt(src.initiative, 0, -20, 50),
    speed: String(src.speed ?? "9m").trim() || "9m",
    maxHp: clampInt(src.maxHp, 10, 1, 9999),
    currentHp: clampInt(src.currentHp, 10, -999, 9999),
    tempHp: clampInt(src.tempHp, 0, 0, 9999),
    hitDice: String(src.hitDice ?? "1d8").trim() || "1d8",
    proficiencyBonus: clampInt(src.proficiencyBonus, 2, 1, 12),
    abilities: {
      str: clampInt(rawAbilities.str, 10, 1, 30),
      dex: clampInt(rawAbilities.dex, 10, 1, 30),
      con: clampInt(rawAbilities.con, 10, 1, 30),
      int: clampInt(rawAbilities.int, 10, 1, 30),
      wis: clampInt(rawAbilities.wis, 10, 1, 30),
      cha: clampInt(rawAbilities.cha, 10, 1, 30),
    },
    savingThrowProficiencies,
    skillProficiencies,
    languagesAndProficiencies: String(src.languagesAndProficiencies ?? "").trim(),
    featuresAndTraits: String(src.featuresAndTraits ?? "").trim(),
    notes: String(src.notes ?? "").trim(),
    currency: {
      cp: clampInt(rawCurrency.cp, 0, 0, 9999999),
      sp: clampInt(rawCurrency.sp, 0, 0, 9999999),
      ep: clampInt(rawCurrency.ep, 0, 0, 9999999),
      gp: clampInt(rawCurrency.gp, 0, 0, 9999999),
      pp: clampInt(rawCurrency.pp, 0, 0, 9999999),
    },
    inventory,
  };
}
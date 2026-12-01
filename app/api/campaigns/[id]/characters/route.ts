import { NextResponse } from "next/server";
import { pool, getSessionUser } from "@/lib/db";
import { normalizeSheetData } from "@/lib/character-sheet";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { id: campaignId } = await context.params;

  const { rows: memberRows } = await pool.query<{ role: string }>(
    `SELECT role
     FROM campaign_members
     WHERE campaign_id = $1 AND user_id = $2 AND status = 'accepted'`,
    [campaignId, user.id]
  );

  if (memberRows.length === 0) {
    return NextResponse.json(
      { error: "Você não participa desta campanha." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const name = String(body?.name ?? "").trim();
    if (!name) {
      return NextResponse.json(
        { error: "O nome do personagem é obrigatório." },
        { status: 400 }
      );
    }

    const player = String(body?.player ?? "").trim() || null;
    const charClass = String(body?.charClass ?? "").trim() || null;
    const rawLevel = Number(body?.level);
    const level = Number.isFinite(rawLevel)
      ? Math.max(1, Math.min(20, Math.round(rawLevel)))
      : 1;

    const sheetData = normalizeSheetData(body?.sheetData);

    const { rows } = await pool.query(
  `INSERT INTO characters (campaign_id, created_by, name, player, char_class, level, sheet_data)
   VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)
   RETURNING id, created_by AS "createdBy", name, player, char_class AS "charClass", level, sheet_data, portrait_url AS "portraitUrl"`,
  [campaignId, user.id, name, player, charClass, level, JSON.stringify(sheetData)]
);

const created = rows[0];
return NextResponse.json(
  {
    character: {
      id: created.id,
      createdBy: created.createdBy,
      canEdit: true,
      name: created.name,
      player: created.player,
      charClass: created.charClass,
      level: created.level,
      portraitUrl: created.portraitUrl ?? null,
      sheetData: normalizeSheetData(created.sheet_data),
    },
  },
  { status: 201 }
);
  } catch (err) {
    console.error("Erro em POST /api/campaigns/[id]/characters:", err);
    return NextResponse.json(
      { error: "Erro interno ao criar personagem." },
      { status: 500 }
    );
  }
}
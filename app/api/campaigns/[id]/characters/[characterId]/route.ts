import { NextResponse } from "next/server";
import { pool, getSessionUser } from "@/lib/db";
import { normalizeSheetData } from "@/lib/character-sheet";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string; characterId: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { id: campaignId, characterId } = await context.params;

  const { rows: memberRows } = await pool.query<{ role: string }>(
    `SELECT role
     FROM campaign_members
     WHERE campaign_id = $1 AND user_id = $2 AND status = 'accepted'`,
    [campaignId, user.id]
  );

  if (memberRows.length === 0) {
    return NextResponse.json(
      { error: "Sem permissão nesta campanha." },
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
      `UPDATE characters
       SET name = $1,
           player = $2,
           char_class = $3,
           level = $4,
           sheet_data = $5::jsonb
       WHERE id = $6 AND campaign_id = $7
       RETURNING id, name, player, char_class AS "charClass", level, sheet_data`,
      [
        name,
        player,
        charClass,
        level,
        JSON.stringify(sheetData),
        characterId,
        campaignId,
      ]
    );

    if (rows.length === 0) {
      return NextResponse.json(
        { error: "Personagem não encontrado." },
        { status: 404 }
      );
    }

    const updated = rows[0];
    return NextResponse.json({
      character: {
        id: updated.id,
        name: updated.name,
        player: updated.player,
        charClass: updated.charClass,
        level: updated.level,
        sheetData: normalizeSheetData(updated.sheet_data),
      },
    });
  } catch (err) {
    console.error("Erro em PATCH /api/campaigns/[id]/characters/[characterId]:", err);
    return NextResponse.json(
      { error: "Erro interno ao atualizar personagem." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string; characterId: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { id: campaignId, characterId } = await context.params;

  const { rows: memberRows } = await pool.query<{ role: string }>(
    `SELECT role
     FROM campaign_members
     WHERE campaign_id = $1 AND user_id = $2 AND status = 'accepted'`,
    [campaignId, user.id]
  );

  if (memberRows[0]?.role !== "master") {
    return NextResponse.json(
      { error: "Apenas o Mestre pode excluir personagens." },
      { status: 403 }
    );
  }

  const { rowCount } = await pool.query(
    `DELETE FROM characters WHERE id = $1 AND campaign_id = $2`,
    [characterId, campaignId]
  );

  if (!rowCount) {
    return NextResponse.json(
      { error: "Personagem não encontrado." },
      { status: 404 }
    );
  }

  return NextResponse.json({ ok: true });
}
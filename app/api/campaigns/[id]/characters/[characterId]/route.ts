import { NextResponse } from "next/server";
import { del } from "@vercel/blob";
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
      { error: "Você não participa desta campanha." },
      { status: 403 }
    );
  }

  const isMaster = memberRows[0].role === "master";

  const { rows: charRows } = await pool.query<{
    created_by: string | null;
    name: string;
    player: string | null;
    char_class: string | null;
    level: number;
    portrait_url: string | null;
    sheet_data: unknown;
  }>(
    `SELECT created_by, name, player, char_class, level, portrait_url, sheet_data
     FROM characters
     WHERE id = $1 AND campaign_id = $2`,
    [characterId, campaignId]
  );

  if (charRows.length === 0) {
    return NextResponse.json(
      { error: "Personagem não encontrado." },
      { status: 404 }
    );
  }

  const existing = charRows[0];
  const isOwner = Boolean(existing.created_by) && existing.created_by === user.id;

  if (!isMaster && !isOwner) {
    return NextResponse.json(
      { error: "Apenas o criador do personagem ou o Mestre podem editar esta ficha." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();

    const nextName =
      body?.name !== undefined ? String(body.name).trim() : existing.name;
    if (!nextName) {
      return NextResponse.json(
        { error: "O nome do personagem é obrigatório." },
        { status: 400 }
      );
    }

    const nextPlayer =
      body?.player !== undefined
        ? String(body.player).trim() || null
        : existing.player;

    const nextCharClass =
      body?.charClass !== undefined
        ? String(body.charClass).trim() || null
        : existing.char_class;

    const rawLevel = body?.level !== undefined ? Number(body.level) : existing.level;
    const nextLevel = Number.isFinite(rawLevel)
      ? Math.max(1, Math.min(20, Math.round(rawLevel)))
      : existing.level;

    const nextSheetData =
      body?.sheetData !== undefined
        ? normalizeSheetData(body.sheetData)
        : normalizeSheetData(existing.sheet_data);

    const { rows: updatedRows } = await pool.query(
      `UPDATE characters
       SET name = $1,
           player = $2,
           char_class = $3,
           level = $4,
           sheet_data = $5::jsonb
       WHERE id = $6 AND campaign_id = $7
       RETURNING id, created_by AS "createdBy", name, player, char_class AS "charClass", level, portrait_url AS "portraitUrl", sheet_data`,
      [
        nextName,
        nextPlayer,
        nextCharClass,
        nextLevel,
        JSON.stringify(nextSheetData),
        characterId,
        campaignId,
      ]
    );

    const updated = updatedRows[0];

    return NextResponse.json({
      character: {
        id: updated.id,
        createdBy: updated.createdBy ?? null,
        canEdit: true,
        name: updated.name,
        player: updated.player,
        charClass: updated.charClass,
        level: updated.level,
        portraitUrl: updated.portraitUrl ?? null,
        sheetData: normalizeSheetData(updated.sheet_data),
      },
    });
  } catch (err) {
    console.error("Erro em PATCH /api/campaigns/[id]/characters/[characterId]:", err);
    return NextResponse.json(
      { error: "Erro interno ao atualizar ficha." },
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

  if (memberRows.length === 0) {
    return NextResponse.json(
      { error: "Você não participa desta campanha." },
      { status: 403 }
    );
  }

  const isMaster = memberRows[0].role === "master";

  const { rows: charRows } = await pool.query<{
    created_by: string | null;
    portrait_url: string | null;
  }>(
    `SELECT created_by, portrait_url
     FROM characters
     WHERE id = $1 AND campaign_id = $2`,
    [characterId, campaignId]
  );

  if (charRows.length === 0) {
    return NextResponse.json(
      { error: "Personagem não encontrado." },
      { status: 404 }
    );
  }

  const isOwner =
    Boolean(charRows[0].created_by) && charRows[0].created_by === user.id;

  if (!isMaster && !isOwner) {
    return NextResponse.json(
      { error: "Apenas o criador do personagem ou o Mestre podem excluir esta ficha." },
      { status: 403 }
    );
  }

  const portraitUrl = charRows[0].portrait_url;

  await pool.query(
    `DELETE FROM characters
     WHERE id = $1 AND campaign_id = $2`,
    [characterId, campaignId]
  );

  if (portraitUrl && portraitUrl.includes(".blob.vercel-storage.com/")) {
    try {
      await del(portraitUrl);
    } catch {
      // ignora falha ao limpar arte no Blob
    }
  }

  return NextResponse.json({ ok: true, id: characterId });
}
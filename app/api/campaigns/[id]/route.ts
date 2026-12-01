import { NextResponse } from "next/server";
import { pool, getSessionUser } from "@/lib/db";
import { normalizeSheetData } from "@/lib/character-sheet";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { id: campaignId } = await context.params;

  const { rows: memberRows } = await pool.query<{ role: string }>(
    `SELECT role FROM campaign_members
     WHERE campaign_id = $1 AND user_id = $2 AND status = 'accepted'`,
    [campaignId, user.id]
  );

  if (memberRows[0]?.role !== "master") {
    return NextResponse.json(
      { error: "Apenas o Mestre pode editar a campanha." },
      { status: 403 }
    );
  }

  const body = await req.json();
  const name = String(body?.name ?? "").trim();
  const system = String(body?.system ?? "").trim();
  const description = String(body?.description ?? "").trim();

  if (!name) {
    return NextResponse.json(
      { error: "O nome da campanha é obrigatório." },
      { status: 400 }
    );
  }

  const { rows } = await pool.query(
    `UPDATE campaigns
     SET name = $1, system = $2, description = $3
     WHERE id = $4
     RETURNING id, name, system, description`,
    [name, system || null, description || null, campaignId]
  );

  if (rows.length === 0) {
    return NextResponse.json(
      { error: "Campanha não encontrada." },
      { status: 404 }
    );
  }

  return NextResponse.json({ campaign: rows[0] });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { id: campaignId } = await context.params;

  const { rows: memberRows } = await pool.query<{ role: string }>(
    `SELECT role FROM campaign_members
     WHERE campaign_id = $1 AND user_id = $2 AND status = 'accepted'`,
    [campaignId, user.id]
  );

  if (memberRows[0]?.role !== "master") {
    return NextResponse.json(
      { error: "Apenas o Mestre pode excluir a campanha." },
      { status: 403 }
    );
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(`DELETE FROM characters WHERE campaign_id = $1`, [
      campaignId,
    ]);
    await client.query(`DELETE FROM campaign_sessions WHERE campaign_id = $1`, [
      campaignId,
    ]);
    await client.query(`DELETE FROM campaign_members WHERE campaign_id = $1`, [
      campaignId,
    ]);
    const { rowCount } = await client.query(
      `DELETE FROM campaigns WHERE id = $1`,
      [campaignId]
    );
    await client.query("COMMIT");

    if (!rowCount) {
      return NextResponse.json(
        { error: "Campanha não encontrada." },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Erro ao excluir campanha:", err);
    return NextResponse.json(
      { error: "Erro ao excluir campanha." },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { id: campaignId } = await context.params;

  const { rows: sessionRows } = await pool.query(
  `SELECT id, date, notes
   FROM campaign_sessions
   WHERE campaign_id = $1
   ORDER BY date ASC NULLS LAST, created_at ASC`,
  [campaignId]
);

  try {
    const { rows: memberRows } = await pool.query<{ role: string }>(
      `SELECT role
       FROM campaign_members
       WHERE campaign_id = $1 AND user_id = $2 AND status = 'accepted'`,
      [campaignId, user.id]
    );

    if (memberRows.length === 0) {
      return NextResponse.json(
        { error: "Campanha não encontrada ou sem permissão." },
        { status: 404 }
      );
    }

    const { rows: campRows } = await pool.query<{
      id: string;
      name: string;
      system: string | null;
      description: string | null;
      cover_image: string | null;
    }>(
      `SELECT id, name, system, description, cover_image
       FROM campaigns
       WHERE id = $1`,
      [campaignId]
    );

    if (campRows.length === 0) {
      return NextResponse.json(
        { error: "Campanha não encontrada." },
        { status: 404 }
      );
    }

const isMaster = memberRows[0].role === "master";

const { rows: characters } = await pool.query(
  `SELECT id, created_by AS "createdBy", name, player, char_class AS "charClass", level, sheet_data, portrait_url AS "portraitUrl"
   FROM characters
   WHERE campaign_id = $1
   ORDER BY created_at ASC`,
  [campaignId]
);

    try {
      await pool.query(
        `UPDATE campaign_members
         SET last_accessed_at = now()
         WHERE campaign_id = $1 AND user_id = $2`,
        [campaignId, user.id]
      );
    } catch {
      // Não bloqueia o carregamento caso a coluna ainda não exista
    }

    const camp = campRows[0];
    return NextResponse.json({
      id: camp.id,
      sessions: sessionRows,
      name: camp.name,
      system: camp.system,
      description: camp.description,
      coverImage: camp.cover_image ?? null,
      role: memberRows[0].role === "master" ? "master" : "player",
      characters: characters.map((c) => ({
      id: c.id,
      createdBy: c.createdBy ?? null,
      canEdit: isMaster || (Boolean(c.createdBy) && c.createdBy === user.id),
      name: c.name,
      player: c.player,
      charClass: c.charClass,
      level: c.level,
      portraitUrl: c.portraitUrl ?? null,
      sheetData: normalizeSheetData(c.sheet_data),
    })),
    });
  } catch (err) {
    console.error("Erro em GET /api/campaigns/[id]:", err);
    return NextResponse.json(
      { error: "Erro interno ao carregar campanha." },
      { status: 500 }
    );
  }
}
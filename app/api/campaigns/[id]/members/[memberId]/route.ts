import { NextResponse } from "next/server";
import { pool, getSessionUser } from "@/lib/db";

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string; memberId: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { id: campaignId, memberId } = await context.params;

  const { rows: camps } = await pool.query(
    `SELECT id, user_id AS owner_id FROM campaigns WHERE id = $1`,
    [campaignId]
  );

  if (camps.length === 0) {
    return NextResponse.json(
      { error: "Campanha não encontrada" },
      { status: 404 }
    );
  }

  if (camps[0].owner_id !== user.id) {
    return NextResponse.json(
      { error: "Apenas o mestre pode remover membros ou convites" },
      { status: 403 }
    );
  }

  const { rowCount } = await pool.query(
    `DELETE FROM campaign_members
     WHERE id = $1
       AND campaign_id = $2
       AND role <> 'master'`,
    [memberId, campaignId]
  );

  if (!rowCount) {
    return NextResponse.json(
      { error: "Membro ou convite não encontrado" },
      { status: 404 }
    );
  }

  return NextResponse.json({ ok: true });
}
import { NextResponse } from "next/server";
import { del } from "@vercel/blob";
import { pool, getSessionUser } from "@/lib/db";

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
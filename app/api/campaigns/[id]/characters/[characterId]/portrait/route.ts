import { NextResponse } from "next/server";
import { del, put } from "@vercel/blob";
import { pool, getSessionUser } from "@/lib/db";

const ALLOWED_TYPES = new Map<string, string>([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);

const MAX_PORTRAIT_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(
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

  const formData = await req.formData();
  const entry = formData.get("file");
  if (!(entry instanceof File)) {
    return NextResponse.json(
      { error: "Envie uma imagem no campo 'file'." },
      { status: 400 }
    );
  }

  const ext = ALLOWED_TYPES.get(entry.type);
  if (!ext) {
    return NextResponse.json(
      { error: "Formato inválido. Use JPG, PNG ou WEBP." },
      { status: 400 }
    );
  }

  if (entry.size === 0 || entry.size > MAX_PORTRAIT_BYTES) {
    return NextResponse.json(
      { error: "A imagem do personagem deve ter até 5 MB." },
      { status: 400 }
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
    { error: "Apenas o criador do personagem ou o Mestre podem editar esta ficha." },
    { status: 403 }
  );
}

  const previousPortrait = charRows[0].portrait_url ?? null;

  const blob = await put(
    `characters/${campaignId}-${characterId}-${Date.now()}.${ext}`,
    entry,
    {
      access: "public",
      contentType: entry.type,
      addRandomSuffix: true,
    }
  );

  await pool.query(
    `UPDATE characters
     SET portrait_url = $1
     WHERE id = $2 AND campaign_id = $3`,
    [blob.url, characterId, campaignId]
  );

  if (
    previousPortrait &&
    previousPortrait.includes(".blob.vercel-storage.com/")
  ) {
    try {
      await del(previousPortrait);
    } catch {
      // ignora erro ao remover imagem anterior
    }
  }

  return NextResponse.json({ portraitUrl: blob.url });
}
import { NextResponse } from "next/server";
import { del, put } from "@vercel/blob";
import { pool, getSessionUser } from "@/lib/db";

const ALLOWED_TYPES = new Map<string, string>([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);

const MAX_BYTES = 7 * 1024 * 1024; // 7 MB para capas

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
    `SELECT role FROM campaign_members
     WHERE campaign_id = $1 AND user_id = $2 AND status = 'accepted'`,
    [campaignId, user.id]
  );

  if (memberRows[0]?.role !== "master") {
    return NextResponse.json(
      { error: "Apenas o Mestre pode alterar a capa da campanha." },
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

  if (entry.size === 0 || entry.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "A imagem de capa deve ter até 7 MB." },
      { status: 400 }
    );
  }

  const { rows: campRows } = await pool.query<{ cover_image: string | null }>(
    `SELECT cover_image FROM campaigns WHERE id = $1`,
    [campaignId]
  );
  const previousCover = campRows[0]?.cover_image ?? null;

  const blob = await put(`covers/${campaignId}-${Date.now()}.${ext}`, entry, {
    access: "public",
    contentType: entry.type,
    addRandomSuffix: true,
  });

  await pool.query(
    `UPDATE campaigns SET cover_image = $1 WHERE id = $2`,
    [blob.url, campaignId]
  );

  if (previousCover && previousCover.includes(".blob.vercel-storage.com/")) {
    try {
      await del(previousCover);
    } catch {
      // ignora erro ao remover capa antiga
    }
  }

  return NextResponse.json({ coverImage: blob.url });
}
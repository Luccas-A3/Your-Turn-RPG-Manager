import { NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { pool, getSessionUser } from "@/lib/db";

const ALLOWED_TYPES = new Map<string, string>([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);

const MAX_BYTES = 2 * 1024 * 1024; // 2 MB

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const formData = await req.formData();
  const entry = formData.get("file");

  if (!(entry instanceof File)) {
    return NextResponse.json(
      { error: "Envie um arquivo de imagem no campo 'file'." },
      { status: 400 }
    );
  }

  const ext = ALLOWED_TYPES.get(entry.type);
  if (!ext) {
    return NextResponse.json(
      { error: "Formato inválido. Use PNG, JPG ou WEBP." },
      { status: 400 }
    );
  }

  if (entry.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "A imagem deve ter no máximo 2 MB." },
      { status: 400 }
    );
  }

  const filename = `avatars/${user.id}-${Date.now()}.${ext}`;
  const blob = await put(filename, entry, {
    access: "public",
    contentType: entry.type,
  });

  await pool.query(
    `UPDATE "user" SET image = $1, "updatedAt" = now() WHERE id = $2`,
    [blob.url, user.id]
  );

  return NextResponse.json({ image: blob.url });
}
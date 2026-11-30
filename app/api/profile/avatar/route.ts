import { NextResponse } from "next/server";
import { del, put } from "@vercel/blob";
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

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json(
      { error: "BLOB_READ_WRITE_TOKEN não configurado no ambiente." },
      { status: 500 }
    );
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json(
      { error: "Requisição inválida. Envie um FormData." },
      { status: 400 }
    );
  }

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
      { error: "A imagem deve ter até 2 MB." },
      { status: 400 }
    );
  }

  const { rows: prevRows } = await pool.query<{ image: string | null }>(
    `SELECT image FROM "user" WHERE id = $1`,
    [user.id]
  );
  const previousImage = prevRows[0]?.image ?? null;

  const pathname = `avatars/${user.id}-${Date.now()}.${ext}`;
  const blob = await put(pathname, entry, {
    access: "public",
    contentType: entry.type,
    addRandomSuffix: true,
  });

  await pool.query(
    `UPDATE "user" SET image = $1, "updatedAt" = now() WHERE id = $2`,
    [blob.url, user.id]
  );

  // Remove o arquivo antigo do Blob se ele pertencia ao Vercel Blob
  if (previousImage && previousImage.includes(".blob.vercel-storage.com/")) {
    try {
      await del(previousImage);
    } catch {
      // Não falha o upload se a limpeza do arquivo anterior não puder ocorrer
    }
  }

  return NextResponse.json({ image: blob.url }, { status: 200 });
}
import { NextResponse } from "next/server";
import { pool, getSessionUser } from "@/lib/db";

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();
  const campaignId = (searchParams.get("campaignId") || "").trim();

  if (q.length < 2) {
    return NextResponse.json({ users: [] });
  }

  const pattern = `%${q}%`;

  if (campaignId) {
    const { rows } = await pool.query(
      `SELECT
         u.id,
         u.name,
         u.email,
         u.image,
         cm.status AS member_status,
         cm.role AS member_role
       FROM "user" u
       LEFT JOIN campaign_members cm
         ON cm.user_id = u.id AND cm.campaign_id = $3
       WHERE u.id <> $1
         AND (u.name ILIKE $2 OR u.email ILIKE $2)
       ORDER BY u.name ASC NULLS LAST, u.email ASC
       LIMIT 10`,
      [user.id, pattern, campaignId]
    );

    return NextResponse.json({ users: rows });
  }

  const { rows } = await pool.query(
    `SELECT id, name, email, image
     FROM "user"
     WHERE id <> $1
       AND (name ILIKE $2 OR email ILIKE $2)
     ORDER BY name ASC NULLS LAST, email ASC
     LIMIT 10`,
    [user.id, pattern]
  );

  return NextResponse.json({ users: rows });
}
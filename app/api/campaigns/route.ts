import { NextResponse } from "next/server";
import { pool, getSessionUser } from "@/lib/db";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  try {
    const { rows } = await pool.query(
      `SELECT
         c.id,
         c.name,
         c.system,
         c.description,
         c.cover_image AS "coverImage",
         c.created_at AS "createdAt",
         cm.role,
         cm.last_accessed_at AS "lastAccessedAt",
         (SELECT COUNT(*)::int FROM campaign_sessions cs WHERE cs.campaign_id = c.id) AS "sessionsCount",
         (SELECT COUNT(*)::int FROM campaign_members cm2 WHERE cm2.campaign_id = c.id AND cm2.status = 'accepted') AS "playersCount"
       FROM campaigns c
       JOIN campaign_members cm ON cm.campaign_id = c.id
       WHERE cm.user_id = $1
         AND cm.status = 'accepted'
       ORDER BY c.created_at DESC`,
      [user.id]
    );

    return NextResponse.json({ campaigns: rows });
  } catch (err) {
    console.error("Erro em GET /api/campaigns:", err);
    return NextResponse.json(
      { error: "Erro interno ao carregar campanhas." },
      { status: 500 }
    );
  }
}
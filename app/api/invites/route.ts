import { NextResponse } from "next/server";
import { pool, getSessionUser } from "@/lib/db";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { rows } = await pool.query(
    `SELECT
       cm.id,
       cm.campaign_id AS "campaignId",
       cm.status,
       cm.created_at AS "createdAt",
       c.name AS "campaignName",
       c.system AS "campaignSystem",
       inviter.name AS "invitedByName",
       inviter.email AS "invitedByEmail"
     FROM campaign_members cm
     JOIN campaigns c ON c.id = cm.campaign_id
     LEFT JOIN "user" inviter ON inviter.id = cm.invited_by
     WHERE cm.user_id = $1
       AND cm.status = 'pending'
     ORDER BY cm.created_at DESC`,
    [user.id]
  );

  return NextResponse.json({ invites: rows });
}
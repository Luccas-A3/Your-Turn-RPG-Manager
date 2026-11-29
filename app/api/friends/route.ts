import { NextResponse } from "next/server";
import { pool, getSessionUser } from "@/lib/db";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { rows } = await pool.query(
    `SELECT
       f.id,
       f.requester_id AS "requesterId",
       f.status,
       CASE WHEN f.user_a = $1 THEN f.user_b ELSE f.user_a END AS "friendId",
       u.name,
       u.email,
       u.image
     FROM friendships f
     JOIN "user" u
       ON u.id = CASE WHEN f.user_a = $1 THEN f.user_b ELSE f.user_a END
     WHERE (f.user_a = $1 OR f.user_b = $1)
       AND f.status IN ('accepted', 'pending')
     ORDER BY f.created_at DESC`,
    [user.id]
  );

  const friends = rows.filter((r) => r.status === "accepted");
  const incomingRequests = rows.filter(
    (r) => r.status === "pending" && r.requesterId !== user.id
  );
  const outgoingRequests = rows.filter(
    (r) => r.status === "pending" && r.requesterId === user.id
  );

  return NextResponse.json({
    friends,
    incomingRequests,
    outgoingRequests,
  });
}
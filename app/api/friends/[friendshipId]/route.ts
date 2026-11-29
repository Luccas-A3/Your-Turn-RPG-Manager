import { NextResponse } from "next/server";
import { pool, getSessionUser } from "@/lib/db";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ friendshipId: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { friendshipId } = await context.params;
  const body = await req.json();
  const action = body?.action;

  if (action !== "accept" && action !== "decline") {
    return NextResponse.json({ error: "Ação inválida" }, { status: 400 });
  }

  const nextStatus = action === "accept" ? "accepted" : "declined";

  const { rows } = await pool.query(
    `UPDATE friendships
     SET status = $1, updated_at = now()
     WHERE id = $2
       AND (user_a = $3 OR user_b = $3)
       AND requester_id <> $3
       AND status = 'pending'
     RETURNING id, status`,
    [nextStatus, friendshipId, user.id]
  );

  if (rows.length === 0) {
    return NextResponse.json(
      { error: "Solicitação não encontrada" },
      { status: 404 }
    );
  }

  return NextResponse.json({ friendship: rows[0] });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ friendshipId: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { friendshipId } = await context.params;

  const { rowCount } = await pool.query(
    `DELETE FROM friendships
     WHERE id = $1 AND (user_a = $2 OR user_b = $2)`,
    [friendshipId, user.id]
  );

  if (!rowCount) {
    return NextResponse.json(
      { error: "Amizade não encontrada" },
      { status: 404 }
    );
  }

  return NextResponse.json({ ok: true });
}
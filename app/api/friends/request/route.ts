import { NextResponse } from "next/server";
import { pool, getSessionUser } from "@/lib/db";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const body = await req.json();
  const targetUserId =
    typeof body?.targetUserId === "string" ? body.targetUserId.trim() : "";

  if (!targetUserId || targetUserId === user.id) {
    return NextResponse.json(
      { error: "Usuário alvo inválido" },
      { status: 400 }
    );
  }

  const { rows: targetRows } = await pool.query(
    `SELECT id FROM "user" WHERE id = $1`,
    [targetUserId]
  );
  if (targetRows.length === 0) {
    return NextResponse.json(
      { error: "Usuário não encontrado" },
      { status: 404 }
    );
  }

  const [userA, userB] = [user.id, targetUserId].sort();

  const { rows: existing } = await pool.query(
    `SELECT id, status FROM friendships WHERE user_a = $1 AND user_b = $2`,
    [userA, userB]
  );

  if (existing.length > 0) {
    if (existing[0].status === "accepted") {
      return NextResponse.json(
        { error: "Vocês já são amigos" },
        { status: 409 }
      );
    }
    if (existing[0].status === "pending") {
      return NextResponse.json(
        { error: "Já existe uma solicitação pendente" },
        { status: 409 }
      );
    }

    const { rows: reopened } = await pool.query(
      `UPDATE friendships
       SET requester_id = $1, status = 'pending', updated_at = now()
       WHERE id = $2
       RETURNING id, status`,
      [user.id, existing[0].id]
    );
    return NextResponse.json({ friendship: reopened[0] }, { status: 201 });
  }

  const { rows: created } = await pool.query(
    `INSERT INTO friendships (user_a, user_b, requester_id, status)
     VALUES ($1, $2, $3, 'pending')
     RETURNING id, status`,
    [userA, userB, user.id]
  );

  return NextResponse.json({ friendship: created[0] }, { status: 201 });
}
import { NextResponse } from "next/server";
import { pool, getSessionUser } from "@/lib/db";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ memberId: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { memberId } = await context.params;
  const body = await req.json();
  const action = body?.action;

  if (action !== "accept" && action !== "decline") {
    return NextResponse.json(
      { error: "Ação inválida. Use 'accept' ou 'decline'." },
      { status: 400 }
    );
  }

  const nextStatus = action === "accept" ? "accepted" : "declined";

  const { rows } = await pool.query(
    `UPDATE campaign_members
     SET status = $1
     WHERE id = $2
       AND user_id = $3
       AND status = 'pending'
     RETURNING id, campaign_id AS "campaignId", role, status`,
    [nextStatus, memberId, user.id]
  );

  if (rows.length === 0) {
    return NextResponse.json(
      { error: "Convite não encontrado ou já respondido" },
      { status: 404 }
    );
  }

  return NextResponse.json({ invite: rows[0] });
}
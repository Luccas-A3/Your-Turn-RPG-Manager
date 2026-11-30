import { NextResponse } from "next/server";
import { pool, getSessionUser } from "@/lib/db";

async function getCampaignAccess(campaignId: string, userId: string) {
  const { rows: camps } = await pool.query(
    `SELECT id, user_id AS owner_id FROM campaigns WHERE id = $1`,
    [campaignId]
  );

  if (camps.length === 0) {
    return { exists: false as const, role: null as "master" | "player" | null };
  }

  if (camps[0].owner_id === userId) {
    return { exists: true as const, role: "master" as const };
  }

  const { rows: members } = await pool.query(
    `SELECT role, status
     FROM campaign_members
     WHERE campaign_id = $1 AND user_id = $2`,
    [campaignId, userId]
  );

  if (members.length === 0 || members[0].status !== "accepted") {
    return { exists: true as const, role: null as "master" | "player" | null };
  }

  return {
    exists: true as const,
    role: (members[0].role === "master" ? "master" : "player") as
      | "master"
      | "player",
  };
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { id: campaignId } = await context.params;
  const access = await getCampaignAccess(campaignId, user.id);

  if (!access.exists) {
    return NextResponse.json(
      { error: "Campanha não encontrada" },
      { status: 404 }
    );
  }

  if (!access.role) {
    return NextResponse.json({ error: "Acesso negado" }, { status: 403 });
  }

  const { rows: members } = await pool.query(
    `SELECT
       cm.id,
       cm.user_id AS "userId",
       cm.role,
       cm.status,
       cm.created_at AS "createdAt",
       u.name,
       u.email,
       u.image
     FROM campaign_members cm
     JOIN "user" u ON u.id = cm.user_id
     WHERE cm.campaign_id = $1
     ORDER BY
       CASE cm.role WHEN 'master' THEN 0 ELSE 1 END,
       cm.created_at ASC`,
    [campaignId]
  );

  return NextResponse.json({
    currentUserRole: access.role,
    members,
  });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { id: campaignId } = await context.params;
  const access = await getCampaignAccess(campaignId, user.id);

  if (!access.exists) {
    return NextResponse.json(
      { error: "Campanha não encontrada" },
      { status: 404 }
    );
  }

  if (access.role !== "master") {
    return NextResponse.json(
      { error: "Apenas o mestre pode convidar usuários" },
      { status: 403 }
    );
  }

  const body = await req.json();
  const targetUserId =
    typeof body?.targetUserId === "string" ? body.targetUserId.trim() : "";

  if (!targetUserId) {
    return NextResponse.json(
      { error: "Usuário alvo é obrigatório" },
      { status: 400 }
    );
  }

  if (targetUserId === user.id) {
    return NextResponse.json(
      { error: "Você já é o mestre desta campanha" },
      { status: 400 }
    );
  }

  const { rows: targetUsers } = await pool.query(
    `SELECT id, name, email FROM "user" WHERE id = $1`,
    [targetUserId]
  );

  if (targetUsers.length === 0) {
    return NextResponse.json(
      { error: "Usuário não encontrado" },
      { status: 404 }
    );
  }

  const { rows: existing } = await pool.query(
    `SELECT id, status FROM campaign_members WHERE campaign_id = $1 AND user_id = $2`,
    [campaignId, targetUserId]
  );

  if (existing.length > 0) {
    const current = existing[0];
    if (current.status === "accepted" || current.status === "pending") {
      return NextResponse.json(
        { error: "Usuário já convidado ou participante da campanha" },
        { status: 409 }
      );
    }

    const { rows: reopened } = await pool.query(
      `UPDATE campaign_members
       SET status = 'pending', role = 'player', invited_by = $3
       WHERE id = $1
       RETURNING id, user_id AS "userId", role, status, created_at AS "createdAt"`,
      [current.id, targetUserId, user.id]
    );

    return NextResponse.json(
      {
        member: {
          ...reopened[0],
          name: targetUsers[0].name,
          email: targetUsers[0].email,
        },
      },
      { status: 201 }
    );
  }

  const { rows: inserted } = await pool.query(
    `INSERT INTO campaign_members (campaign_id, user_id, role, status, invited_by)
     VALUES ($1, $2, 'player', 'pending', $3)
     RETURNING id, user_id AS "userId", role, status, created_at AS "createdAt"`,
    [campaignId, targetUserId, user.id]
  );

  return NextResponse.json(
    {
      member: {
        ...inserted[0],
        name: targetUsers[0].name,
        email: targetUsers[0].email,
      },
    },
    { status: 201 }
  );
}
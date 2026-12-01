import { NextResponse } from "next/server";
import { pool, getSessionUser } from "@/lib/db";

async function assertAcceptedMember(campaignId: string, userId: string) {
  const { rows } = await pool.query<{ role: string }>(
    `SELECT role
     FROM campaign_members
     WHERE campaign_id = $1 AND user_id = $2 AND status = 'accepted'`,
    [campaignId, userId]
  );
  return rows[0] ?? null;
}

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { id: campaignId } = await context.params;
  const member = await assertAcceptedMember(campaignId, user.id);
  if (!member) {
    return NextResponse.json(
      { error: "Você não participa desta campanha." },
      { status: 403 }
    );
  }

  const url = new URL(req.url);
  const after = url.searchParams.get("after");

  try {
    const params: string[] = [campaignId];
    let afterClause = "";
    if (after) {
      params.push(after);
      afterClause = `AND m.created_at > $2::timestamptz`;
    }

    const { rows } = await pool.query(
      `SELECT
         m.id,
         m.user_id AS "userId",
         m.content,
         m.created_at AS "createdAt",
         u.name,
         u.email,
         u.image,
         cm.role
       FROM campaign_messages m
       LEFT JOIN "user" u ON u.id = m.user_id
       LEFT JOIN campaign_members cm
         ON cm.campaign_id = m.campaign_id AND cm.user_id = m.user_id
       WHERE m.campaign_id = $1
         ${afterClause}
       ORDER BY m.created_at ASC
       LIMIT 200`,
      params
    );

    return NextResponse.json({ messages: rows });
  } catch (err) {
    console.error("Erro em GET /api/campaigns/[id]/messages:", err);
    return NextResponse.json(
      { error: "Erro interno ao carregar mensagens." },
      { status: 500 }
    );
  }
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
  const member = await assertAcceptedMember(campaignId, user.id);
  if (!member) {
    return NextResponse.json(
      { error: "Você não participa desta campanha." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const content = String(body?.content ?? "").trim();

    if (!content) {
      return NextResponse.json(
        { error: "A mensagem não pode estar vazia." },
        { status: 400 }
      );
    }

    if (content.length > 2000) {
      return NextResponse.json(
        { error: "A mensagem deve ter no máximo 2000 caracteres." },
        { status: 400 }
      );
    }

    const { rows } = await pool.query(
      `WITH inserted AS (
         INSERT INTO campaign_messages (campaign_id, user_id, content)
         VALUES ($1, $2, $3)
         RETURNING id, campaign_id, user_id, content, created_at
       )
       SELECT
         i.id,
         i.user_id AS "userId",
         i.content,
         i.created_at AS "createdAt",
         COALESCE(u.name, $4) AS name,
         COALESCE(u.email, $5) AS email,
         u.image,
         $6 AS role
       FROM inserted i
       LEFT JOIN "user" u ON u.id = i.user_id`,
      [
        campaignId,
        user.id,
        content,
        user.name || "Jogador",
        user.email || "",
        member.role,
      ]
    );

    return NextResponse.json({ message: rows[0] }, { status: 201 });
  } catch (err) {
    console.error("Erro em POST /api/campaigns/[id]/messages:", err);
    return NextResponse.json(
      { error: "Erro interno ao enviar mensagem." },
      { status: 500 }
    );
  }
}
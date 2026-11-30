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

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const name = String(body?.name ?? "").trim();
    const system = String(body?.system ?? "").trim();
    const description = String(body?.description ?? "").trim();

    if (!name) {
      return NextResponse.json(
        { error: "O nome da campanha é obrigatório." },
        { status: 400 }
      );
    }

    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const { rows } = await client.query<{
        id: string;
        name: string;
        system: string | null;
        description: string | null;
        coverImage: string | null;
        createdAt: string;
      }>(
        `INSERT INTO campaigns (name, system, description)
         VALUES ($1, $2, $3)
         RETURNING
           id,
           name,
           system,
           description,
           cover_image AS "coverImage",
           created_at AS "createdAt"`,
        [name, system || null, description || null]
      );

      const created = rows[0];

      await client.query(
        `INSERT INTO campaign_members (campaign_id, user_id, role, status, last_accessed_at)
         VALUES ($1, $2, 'master', 'accepted', now())`,
        [created.id, user.id]
      );

      await client.query("COMMIT");

      return NextResponse.json(
        {
          id: created.id,
          campaign: {
            ...created,
            role: "master",
            sessionsCount: 0,
            playersCount: 1,
          },
        },
        { status: 201 }
      );
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error("Erro em POST /api/campaigns:", err);
    return NextResponse.json(
      { error: "Erro interno ao criar campanha." },
      { status: 500 }
    );
  }
}

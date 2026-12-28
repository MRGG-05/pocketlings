import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { saves } from "@/db/schema";
import { parseSave } from "@/game/rules";

export const dynamic = "force-dynamic";

const ID = /^[0-9a-f-]{36}$/;
const MAX_BYTES = 64_000;

let ready: Promise<unknown> | null = null;
/** Legt die Tabelle bei Bedarf an, damit eine frische Datenbank ohne Migration funktioniert. */
function ensureTable() {
  ready ??= db
    .execute(sql`create table if not exists saves (player_id text primary key, data jsonb not null, updated_at timestamptz not null default now())`)
    .catch((e) => {
      ready = null;
      throw e;
    });
  return ready;
}

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("playerId") ?? "";
  if (!ID.test(id)) return Response.json({ error: "Ungültige Spieler-ID" }, { status: 400 });
  try {
    await ensureTable();
    const [row] = await db.select().from(saves).where(eq(saves.playerId, id));
    return Response.json({ save: row ? parseSave(row.data) : null });
  } catch (error) {
    console.error("Laden fehlgeschlagen", error);
    return Response.json({ error: "Datenbank nicht erreichbar" }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const raw = await request.text();
  if (raw.length > MAX_BYTES) return Response.json({ error: "Spielstand zu groß" }, { status: 413 });
  let body: { playerId?: unknown; save?: unknown };
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ error: "Kein gültiges JSON" }, { status: 400 });
  }
  const id = typeof body?.playerId === "string" ? body.playerId : "";
  const data = parseSave(body?.save);
  if (!ID.test(id) || !data) return Response.json({ error: "Ungültige Daten" }, { status: 400 });
  try {
    await ensureTable();
    await db
      .insert(saves)
      .values({ playerId: id, data })
      .onConflictDoUpdate({ target: saves.playerId, set: { data, updatedAt: new Date() } });
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Speichern fehlgeschlagen", error);
    return Response.json({ error: "Datenbank nicht erreichbar" }, { status: 503 });
  }
}

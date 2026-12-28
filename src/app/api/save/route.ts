import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { saves } from "@/db/schema";
import { isSaveData, SLOT_PATTERN } from "@/game/save";

export const dynamic = "force-dynamic";

// Die Tabelle wird bei Bedarf angelegt, damit die Vorschau ohne manuellen Push läuft.
let ready: Promise<unknown> | null = null;
function ensureTable() {
  ready ??= db
    .execute(sql`create table if not exists saves (slot varchar(36) primary key, data jsonb not null, updated_at timestamptz not null default now())`)
    .catch((e) => {
      ready = null;
      throw e;
    });
  return ready;
}

export async function GET(req: Request) {
  const slot = new URL(req.url).searchParams.get("slot") ?? "";
  if (!SLOT_PATTERN.test(slot)) return Response.json({ error: "Ungültiger Slot" }, { status: 400 });
  try {
    await ensureTable();
    const [row] = await db.select().from(saves).where(eq(saves.slot, slot)).limit(1);
    return Response.json({ data: row?.data ?? null });
  } catch {
    return Response.json({ error: "Datenbank nicht erreichbar" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const text = await req.text();
  if (text.length > 20_000) return Response.json({ error: "Zu groß" }, { status: 413 });
  let body: { slot?: unknown; data?: unknown };
  try {
    body = JSON.parse(text);
  } catch {
    return Response.json({ error: "Kein JSON" }, { status: 400 });
  }
  const { slot, data } = body ?? {};
  if (typeof slot !== "string" || !SLOT_PATTERN.test(slot) || !isSaveData(data))
    return Response.json({ error: "Ungültiger Spielstand" }, { status: 400 });
  try {
    await ensureTable();
    await db.insert(saves).values({ slot, data }).onConflictDoUpdate({ target: saves.slot, set: { data, updatedAt: new Date() } });
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "Datenbank nicht erreichbar" }, { status: 500 });
  }
}

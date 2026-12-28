import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { players } from "@/db/schema";
import { ID_RE, sanitizeSave } from "@/game/saveValidation";

export const runtime = "nodejs";

/** Loads a save by profile id. Returns `{ save: null }` for new profiles. */
export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!ID_RE.test(id)) return NextResponse.json({ error: "Ungültige Profil-ID." }, { status: 400 });

  const rows = await db.select().from(players).where(eq(players.id, id)).limit(1);
  const row = rows[0];
  if (!row) return NextResponse.json({ save: null });

  return NextResponse.json({
    save: {
      name: row.name,
      pos: { x: row.posX, z: row.posZ },
      party: row.party,
      box: row.box,
      inventory: row.inventory,
      updatedAt: row.updatedAt,
    },
  });
}

/** Creates or replaces the save for a profile id. */
export async function PUT(request: Request) {
  const body = (await request.json().catch(() => null)) as { id?: unknown; save?: unknown } | null;
  const id = typeof body?.id === "string" ? body.id : "";
  if (!ID_RE.test(id)) return NextResponse.json({ error: "Ungültige Profil-ID." }, { status: 400 });

  const save = sanitizeSave(body?.save);
  if (!save) return NextResponse.json({ error: "Ungültiger Spielstand." }, { status: 422 });

  const now = new Date();
  await db
    .insert(players)
    .values({
      id,
      name: save.name,
      posX: save.pos.x,
      posZ: save.pos.z,
      party: save.party,
      box: save.box,
      inventory: save.inventory,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: players.id,
      set: {
        name: save.name,
        posX: save.pos.x,
        posZ: save.pos.z,
        party: save.party,
        box: save.box,
        inventory: save.inventory,
        updatedAt: now,
      },
    });

  return NextResponse.json({ ok: true, updatedAt: now.toISOString() });
}

/** Deletes a profile's save (used by "Neues Spiel"). */
export async function DELETE(request: Request) {
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!ID_RE.test(id)) return NextResponse.json({ error: "Ungültige Profil-ID." }, { status: 400 });
  await db.delete(players).where(eq(players.id, id));
  return NextResponse.json({ ok: true });
}

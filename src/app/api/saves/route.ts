import { desc, eq, sql } from "drizzle-orm";
import { DatabaseUnavailableError, getDb } from "@/db";
import { ensureSchema } from "@/db/ensure";
import { saveGames } from "@/db/schema";
import { isOwnerToken, parseSaveData } from "@/lib/save-validation";

export const dynamic = "force-dynamic";

const fail = (message: string, status: number) => Response.json({ error: message }, { status });

const unavailable = () => fail("Datenbank nicht konfiguriert.", 503);

export async function GET(request: Request) {
  const owner = new URL(request.url).searchParams.get("owner");
  if (!isOwnerToken(owner)) return fail("Ungültige Kennung.", 400);
  try {
    await ensureSchema();
    const saves = await getDb()
      .select({
        id: saveGames.id,
        slot: saveGames.slot,
        playerName: saveGames.playerName,
        badges: saveGames.badges,
        dexCaught: saveGames.dexCaught,
        playSeconds: saveGames.playSeconds,
        updatedAt: saveGames.updatedAt,
      })
      .from(saveGames)
      .where(eq(saveGames.ownerToken, owner))
      .orderBy(desc(saveGames.updatedAt))
      .limit(10);
    return Response.json({ saves });
  } catch (error) {
    if (error instanceof DatabaseUnavailableError) return unavailable();
    console.error("Listing saves failed", error);
    return fail("Datenbank nicht erreichbar.", 500);
  }
}

export async function PUT(request: Request) {
  let body: { owner?: unknown; slot?: unknown; data?: unknown };
  try {
    body = await request.json();
  } catch {
    return fail("Ungültige Anfrage.", 400);
  }
  const { owner, slot } = body;
  if (!isOwnerToken(owner)) return fail("Ungültige Kennung.", 400);
  if (typeof slot !== "number" || ![1, 2, 3].includes(slot)) return fail("Ungültiger Speicherplatz.", 400);
  const data = parseSaveData(body.data);
  if (!data) return fail("Spielstand ist beschädigt.", 400);
  const values = {
    ownerToken: owner,
    slot,
    playerName: data.playerName.trim().slice(0, 32),
    badges: data.badges.length,
    dexCaught: data.caught.length,
    playSeconds: Math.max(0, Math.round(data.playSeconds)),
    data,
  };
  try {
    await ensureSchema();
    const [row] = await getDb()
      .insert(saveGames)
      .values(values)
      .onConflictDoUpdate({
        target: [saveGames.ownerToken, saveGames.slot],
        set: { ...values, updatedAt: sql`now()` },
      })
      .returning({ id: saveGames.id });
    return Response.json({ id: row.id });
  } catch (error) {
    if (error instanceof DatabaseUnavailableError) return unavailable();
    console.error("Saving failed", error);
    return fail("Speichern fehlgeschlagen.", 500);
  }
}

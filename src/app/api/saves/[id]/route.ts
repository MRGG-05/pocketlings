import { and, eq } from "drizzle-orm";
import { DatabaseUnavailableError, getDb } from "@/db";
import { ensureSchema } from "@/db/ensure";
import { saveGames } from "@/db/schema";
import { isOwnerToken, isUuid } from "@/lib/save-validation";

export const dynamic = "force-dynamic";

const fail = (message: string, status: number) => Response.json({ error: message }, { status });

const unavailable = () => fail("Datenbank nicht konfiguriert.", 503);

async function params(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const owner = new URL(request.url).searchParams.get("owner");
  if (!isUuid(id) || !isOwnerToken(owner)) return null;
  return and(eq(saveGames.id, id), eq(saveGames.ownerToken, owner));
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const where = await params(request, context);
  if (!where) return fail("Ungültige Anfrage.", 400);
  try {
    await ensureSchema();
    const [row] = await getDb().select({ slot: saveGames.slot, data: saveGames.data }).from(saveGames).where(where).limit(1);
    if (!row) return fail("Nicht gefunden.", 404);
    return Response.json(row);
  } catch (error) {
    if (error instanceof DatabaseUnavailableError) return unavailable();
    console.error("Loading save failed", error);
    return fail("Datenbank nicht erreichbar.", 500);
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const where = await params(request, context);
  if (!where) return fail("Ungültige Anfrage.", 400);
  try {
    await ensureSchema();
    await getDb().delete(saveGames).where(where);
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof DatabaseUnavailableError) return unavailable();
    console.error("Deleting save failed", error);
    return fail("Löschen fehlgeschlagen.", 500);
  }
}

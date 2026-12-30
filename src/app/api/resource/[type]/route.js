import { NextResponse } from "next/server";
import { getMe } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { MODEL, canWrite, toData, validate } from "@/lib/resources";

export async function POST(req, { params }) {
  const me = await getMe();
  if (!me) return NextResponse.json({ error: "Nicht angemeldet." }, { status: 401 });
  const { type } = await params;
  const model = MODEL[type];
  if (!model) return NextResponse.json({ error: "Unbekannte Ressource." }, { status: 404 });
  if (!canWrite(type, me.role)) return NextResponse.json({ error: "Keine Berechtigung." }, { status: 403 });

  const body = await req.json();
  const data = toData(type, body);

  const problem = await validate(type, data, body.id, prisma);
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });

  // Eigentümer für persönliche Passwörter erzwingen
  if (type === "userPw") data.ownerId = me.id;

  try {
    let record;
    if (type === "guides") {
      const ids = (Array.isArray(body.deviceIds) ? body.deviceIds : []).map((id) => ({ id }));
      record = await prisma.guide.upsert({
        where: { id: body.id || "" },
        create: { ...(body.id ? { id: body.id } : {}), ...data, devices: { connect: ids } },
        update: { ...data, devices: { set: ids } },
      });
    } else if (body.id) {
      // Bei eigenen Passwörtern: nur eigene Datensätze bearbeiten
      if (type === "userPw") {
        const existing = await prisma.userPassword.findUnique({ where: { id: body.id } });
        if (existing && existing.ownerId !== me.id) {
          return NextResponse.json({ error: "Kein Zugriff." }, { status: 403 });
        }
      }
      record = await prisma[model].upsert({
        where: { id: body.id },
        create: { id: body.id, ...data },
        update: data,
      });
    } else {
      record = await prisma[model].create({ data });
    }
    return NextResponse.json({ ok: true, id: record.id });
  } catch (e) {
    if (e?.code === "P2002") return NextResponse.json({ error: "Diesen Eintrag gibt es schon." }, { status: 409 });
    console.error("upsert", type, e);
    return NextResponse.json({ error: "Speichern fehlgeschlagen." }, { status: 500 });
  }
}

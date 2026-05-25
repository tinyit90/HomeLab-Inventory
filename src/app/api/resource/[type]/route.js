import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { MODEL, canWrite, toData } from "@/lib/resources";

export async function POST(req, { params }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Nicht angemeldet." }, { status: 401 });
  const me = session.user;
  const type = params.type;
  const model = MODEL[type];
  if (!model) return NextResponse.json({ error: "Unbekannte Ressource." }, { status: 404 });
  if (!canWrite(type, me.role)) return NextResponse.json({ error: "Keine Berechtigung." }, { status: 403 });

  const body = await req.json();
  const data = toData(type, body);

  // Eigentümer für persönliche Passwörter erzwingen
  if (type === "userPw") data.ownerId = me.id;

  try {
    let record;
    if (body.id) {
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
    console.error("upsert", type, e);
    return NextResponse.json({ error: "Speichern fehlgeschlagen." }, { status: 500 });
  }
}

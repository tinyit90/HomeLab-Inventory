import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { MODEL, canWrite } from "@/lib/resources";

export async function DELETE(req, { params }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Nicht angemeldet." }, { status: 401 });
  const me = session.user;
  const { type, id } = params;
  const model = MODEL[type];
  if (!model) return NextResponse.json({ error: "Unbekannte Ressource." }, { status: 404 });
  if (!canWrite(type, me.role)) return NextResponse.json({ error: "Keine Berechtigung." }, { status: 403 });

  try {
    if (type === "userPw") {
      const existing = await prisma.userPassword.findUnique({ where: { id } });
      if (!existing || existing.ownerId !== me.id) {
        return NextResponse.json({ error: "Kein Zugriff." }, { status: 403 });
      }
    }
    if (type === "categories") {
      const count = await prisma.device.count({ where: { categoryId: id } });
      if (count > 0) return NextResponse.json({ error: "Kategorie enthält noch Geräte." }, { status: 409 });
    }
    await prisma[model].delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("delete", type, e);
    return NextResponse.json({ error: "Löschen fehlgeschlagen." }, { status: 500 });
  }
}

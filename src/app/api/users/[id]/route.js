import { NextResponse } from "next/server";
import { getMe } from "@/lib/session";
import { prisma } from "@/lib/prisma";

async function requireAdmin() {
  const me = await getMe();
  if (!me) return { error: NextResponse.json({ error: "Nicht angemeldet." }, { status: 401 }) };
  if (me.role !== "admin") return { error: NextResponse.json({ error: "Nur Admins." }, { status: 403 }) };
  return { me };
}

export async function PATCH(req, { params }) {
  const { error, me } = await requireAdmin();
  if (error) return error;
  const { id } = await params;
  if (id === me.id) return NextResponse.json({ error: "Eigene Rolle nicht änderbar." }, { status: 400 });
  const { role } = await req.json();
  if (!["admin", "standard", "guest"].includes(role)) {
    return NextResponse.json({ error: "Ungültige Rolle." }, { status: 400 });
  }
  await prisma.user.update({ where: { id }, data: { role } });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req, { params }) {
  const { error, me } = await requireAdmin();
  if (error) return error;
  const { id } = await params;
  if (id === me.id) return NextResponse.json({ error: "Eigenes Konto nicht löschbar." }, { status: 400 });
  await prisma.user.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { getMe } from "@/lib/session";

export async function POST(req) {
  try {
    const { username, password, name } = await req.json();
    if (!username?.trim() || !password) {
      return NextResponse.json({ error: "Benutzername und Passwort erforderlich." }, { status: 400 });
    }
    if (password.length < 8) {
      return NextResponse.json({ error: "Das Passwort braucht mindestens 8 Zeichen." }, { status: 400 });
    }
    // Nur das allererste Konto darf ohne Anmeldung entstehen.
    const count = await prisma.user.count();
    if (count > 0 && (await getMe())?.role !== "admin") {
      return NextResponse.json({ error: "Neue Konten legt der Administrator an." }, { status: 403 });
    }
    const uname = username.trim().toLowerCase();
    const exists = await prisma.user.findUnique({ where: { username: uname } });
    if (exists) {
      return NextResponse.json({ error: "Benutzername bereits vergeben." }, { status: 409 });
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: {
        username: uname,
        name: name?.trim() || username.trim(),
        passwordHash,
        role: count === 0 ? "admin" : "standard",
      },
    });
    return NextResponse.json({ ok: true, id: user.id });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Serverfehler bei der Registrierung." }, { status: 500 });
  }
}

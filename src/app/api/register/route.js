import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

export async function POST(req) {
  try {
    const { username, password, name } = await req.json();
    if (!username?.trim() || !password) {
      return NextResponse.json({ error: "Benutzername und Passwort erforderlich." }, { status: 400 });
    }
    const uname = username.trim().toLowerCase();
    const exists = await prisma.user.findUnique({ where: { username: uname } });
    if (exists) {
      return NextResponse.json({ error: "Benutzername bereits vergeben." }, { status: 409 });
    }
    const count = await prisma.user.count();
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

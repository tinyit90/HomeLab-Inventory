import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/crypto";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Nicht angemeldet." }, { status: 401 });
  const me = session.user;
  const isAdmin = me.role === "admin";

  const [users, categories, brands, devices, licenses, filament, nozzles, lan, video, serverPw, myPw, allUserPw] =
    await Promise.all([
      prisma.user.findMany({ select: { id: true, username: true, name: true, role: true, createdAt: true } }),
      prisma.category.findMany({ orderBy: { name: "asc" } }),
      prisma.brand.findMany({ orderBy: { name: "asc" } }),
      prisma.device.findMany(),
      prisma.license.findMany(),
      prisma.filament.findMany(),
      prisma.nozzle.findMany(),
      prisma.lanCable.findMany(),
      prisma.videoCable.findMany(),
      isAdmin ? prisma.serverPassword.findMany() : Promise.resolve([]),
      prisma.userPassword.findMany({ where: { ownerId: me.id } }),
      isAdmin ? prisma.userPassword.findMany({ select: { ownerId: true } }) : Promise.resolve([]),
    ]);

  // Marken-Format an Client anpassen: { n, c, t }
  const brandsOut = brands.map((b) => ({ n: b.name, c: b.color, t: b.textColor || undefined }));

  // Kategorien: custom -> Array sicherstellen
  const categoriesOut = categories.map((c) => ({ ...c, custom: Array.isArray(c.custom) ? c.custom : [] }));

  // Geräte: ownerId -> owner, JSON-Felder absichern
  const devicesOut = devices.map((d) => ({
    ...d, owner: d.ownerId || "",
    specs: d.specs && typeof d.specs === "object" ? d.specs : {},
    fields: d.fields && typeof d.fields === "object" ? d.fields : {},
  }));

  // Lizenzen: ownerId -> owner, loginPass entschlüsseln
  const licensesOut = licenses.map((l) => ({ ...l, owner: l.ownerId || "", loginPass: decrypt(l.loginPass) }));

  // Kabel: fromPoint/toPoint -> from/to
  const lanOut = lan.map((c) => ({ ...c, from: c.fromPoint || "", to: c.toPoint || "" }));
  const videoOut = video.map((c) => ({ ...c, from: c.fromPoint || "", to: c.toPoint || "" }));

  // Server-Passwörter (nur Admin) entschlüsseln
  const serverPwOut = serverPw.map((s) => ({ ...s, pass: decrypt(s.pass) }));

  // Eigene Passwörter entschlüsseln
  const userPwOut = { [me.id]: myPw.map((p) => ({ ...p, pass: decrypt(p.pass) })) };

  // Anzahl Passwörter pro Nutzer (nur für Admin-Benutzerübersicht)
  const userPwCounts = {};
  if (isAdmin) for (const p of allUserPw) userPwCounts[p.ownerId] = (userPwCounts[p.ownerId] || 0) + 1;

  return NextResponse.json({
    me,
    users: users.map((u) => ({ ...u, createdAt: u.createdAt.toISOString().slice(0, 10) })),
    categories: categoriesOut,
    brands: brandsOut,
    devices: devicesOut,
    licenses: licensesOut,
    filament,
    nozzles,
    lanCables: lanOut,
    videoCables: videoOut,
    serverPw: serverPwOut,
    userPw: userPwOut,
    userPwCounts,
  });
}

import { getServerSession } from "next-auth/next";
import { authOptions } from "./auth";
import { prisma } from "./prisma";

// Liest den Nutzer bei jeder Anfrage frisch aus der Datenbank, damit gelöschte
// Konten und geänderte Rollen sofort wirken.
export async function getMe() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return null;
  return prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, username: true, name: true, role: true },
  });
}

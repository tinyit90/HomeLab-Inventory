import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getMe } from "@/lib/session";
import { loadExport, toMarkdown } from "@/lib/export-md.cjs";

export const dynamic = "force-dynamic";

export async function GET(req) {
  if (!(await getMe())) return NextResponse.json({ error: "Nicht angemeldet." }, { status: 401 });
  const data = await loadExport(prisma);
  const json = new URL(req.url).searchParams.get("format") === "json";
  const name = `hauslab-${data.createdAt.slice(0, 10)}.${json ? "json" : "md"}`;
  return new NextResponse(json ? JSON.stringify(data, null, 2) : toMarkdown(data), {
    headers: { "Content-Type": json ? "application/json" : "text/markdown; charset=utf-8", "Content-Disposition": `attachment; filename="${name}"` },
  });
}

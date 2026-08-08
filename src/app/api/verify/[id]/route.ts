import { NextResponse } from "next/server";
import { getPass } from "@/lib/store";

export const runtime = "nodejs";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const rec = await getPass(id);
  if (!rec) return NextResponse.json({ valid: false, error: "not-found" }, { status: 404 });

  return NextResponse.json({
    valid: true,
    pass: {
      id: rec.id,
      serial: rec.serial,
      format: rec.format,
      imageUrl: rec.imageUrl,
      name: rec.name,
      title: rec.title,
      role: rec.role,
      stack: rec.stack,
      handle: rec.handle,
      theme: rec.theme,
      frameStyle: rec.frameStyle,
      photoTone: rec.photoTone,
      detailDensity: rec.detailDensity,
      createdAt: rec.createdAt,
    },
  });
}

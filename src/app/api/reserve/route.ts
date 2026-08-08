import { NextResponse } from "next/server";
import { hasDurableStore, nextSerial } from "@/lib/store";

export const runtime = "nodejs";

function makeId() {
  const b = new Uint8Array(8);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(36).padStart(2, "0")).join("").slice(0, 12);
}

/** Claims the id and serial up front so the number and QR drawn on the card
 *  are the real ones, not placeholders swapped in after upload. Called once
 *  the photo decodes, long before anyone presses share. */
export async function POST() {
  try {
    const serial = await nextSerial();
    return NextResponse.json({ id: makeId(), serial, durable: hasDurableStore });
  } catch {
    return NextResponse.json({ id: makeId(), serial: null, durable: false });
  }
}

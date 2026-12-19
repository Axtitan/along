import { NextRequest, NextResponse } from "next/server"
import { put } from "@vercel/blob"
import { parseReport } from "@/lib/reports"

/**
 * Saves an issue report as a small JSON file in a private Vercel Blob store (free tier).
 * Read them with `npm run reports`. Until a store is connected this answers 503 and the app
 * keeps the report on the phone, retrying on the next visit.
 */

const LIMIT = 20
const WINDOW = 60 * 60 * 1000
// Per server instance, so it slows abuse down rather than stopping it. IPs are never stored.
const hits = new Map<string, number[]>()

function tooMany(ip: string) {
  const now = Date.now()
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW)
  recent.push(now)
  if (hits.size > 5000) hits.clear()
  hits.set(ip, recent)
  return recent.length > LIMIT
}

export async function POST(req: NextRequest) {
  if (!process.env.BLOB_STORE_ID && !process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json({ error: "Reports storage is not connected" }, { status: 503 })
  }
  if (tooMany(req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown")) {
    return NextResponse.json({ error: "Too many reports, try again later" }, { status: 429 })
  }

  const text = await req.text()
  let report = null
  try {
    if (text.length <= 8000) report = parseReport(JSON.parse(text))
  } catch {}
  if (!report) return NextResponse.json({ error: "Not a valid report" }, { status: 400 })

  try {
    const received = new Date().toISOString()
    await put(`reports/${received.slice(0, 7)}/${report.id}.json`, JSON.stringify({ ...report, received }, null, 2), {
      access: "private",
      contentType: "application/json",
      addRandomSuffix: false,
      allowOverwrite: true,
    })
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error("report not saved:", err instanceof Error ? err.message : err)
    return NextResponse.json({ error: "Could not save the report" }, { status: 502 })
  }
}

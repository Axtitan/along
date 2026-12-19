#!/usr/bin/env node
/**
 * Prints the issue reports people have sent, newest first.
 *
 *   npm run reports
 *
 * Needs the Vercel CLI logged in and the project linked (`vercel link`), because reports live
 * in a private Blob store. The npm script refreshes .env.local with short-lived credentials.
 */
import { get, list } from "@vercel/blob"

const LABELS = {
  wrong_fare: "Fare is wrong",
  no_keke: "Keke / okada not allowed here",
  stop_moved: "Stop or park has moved",
  route_changed: "Vehicles don't run this way",
}

if (!process.env.BLOB_STORE_ID && !process.env.BLOB_READ_WRITE_TOKEN) {
  console.error("No reports store is connected to this Vercel project yet. See README, \"Issue reports\".")
  process.exit(1)
}

const files = []
let cursor
do {
  const page = await list({ prefix: "reports/", cursor })
  files.push(...page.blobs)
  cursor = page.hasMore ? page.cursor : undefined
} while (cursor)

const reports = []
for (const f of files) {
  const res = await get(f.pathname, { access: "private" })
  if (res?.statusCode === 200) reports.push(JSON.parse(await new Response(res.stream).text()))
}
reports.sort((a, b) => b.at.localeCompare(a.at))

console.log(`${reports.length} report${reports.length === 1 ? "" : "s"}\n`)
for (const r of reports) {
  console.log(`${r.at.slice(0, 16).replace("T", " ")}  ${LABELS[r.issue] ?? r.issue}`)
  for (const ride of r.rides) console.log(`    ${ride}`)
  if (r.details) console.log(`    "${r.details}"`)
  console.log()
}

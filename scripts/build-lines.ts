/**
 * Builds public/data/lines.json: the road path of every line in lib/network.ts, both ways.
 *
 *   npm run build:lines      (run it after changing stops or lines)
 *
 * Most stops sit beside a dual carriageway. Asking a router for "the road nearest this stop" often
 * picks the wrong side, which sends the route kilometres on to turn round. So for each stop we take
 * every road within reach and choose the combination that makes the whole line shortest.
 *
 * Uses the free FOSSGIS OSRM server (© OpenStreetMap contributors). Its fair-use limit is about one
 * request a second, so this goes slowly (2-4 minutes) and saves answers in node_modules/.cache to
 * pick up where it left off.
 */
import fs from "node:fs"
import { CORRIDORS, HUB_MAP } from "../lib/network"
import { km } from "../lib/geo"
import type { LineFile, LineSegment } from "../lib/directions"

const OSRM = "https://routing.openstreetmap.de/routed-car"
const REACH_M = 150
const REACH_APPROX_M = 300
// The server takes up to 100 points at once, and the longest line has 9 stops
const MAX_OPTIONS = 11

type LngLat = [number, number]
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

const CACHE = new URL("../node_modules/.cache/along-lines.json", import.meta.url)
const answers: Record<string, unknown> = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, "utf8")) : {}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function osrm(path: string): Promise<any> {
  if (answers[path]) return answers[path]
  for (let attempt = 1; ; attempt++) {
    await sleep(1500)
    const res = await fetch(`${OSRM}${path}`, {
      headers: { "User-Agent": "Along-Abuja/1.0 (https://github.com/Axtitan/along)" },
      signal: AbortSignal.timeout(30000),
    }).catch(() => null)
    if (res?.ok) {
      answers[path] = await res.json()
      fs.mkdirSync(new URL(".", CACHE), { recursive: true })
      fs.writeFileSync(CACHE, JSON.stringify(answers))
      return answers[path]
    }
    if (attempt === 4) throw new Error(`OSRM failed (${res?.status ?? "no answer"}). Wait a while and run this again; it resumes.`)
    console.log(`  server busy (${res?.status ?? "no answer"}), waiting ${attempt} min`)
    await sleep(attempt * 60_000)
  }
}

const str = (c: LngLat[]) => c.map((p) => `${p[0].toFixed(6)},${p[1].toFixed(6)}`).join(";")

const nearby = new Map<string, LngLat[]>()
async function roadsNear(id: string): Promise<LngLat[]> {
  const known = nearby.get(id)
  if (known) return known
  const h = HUB_MAP[id]
  const j = await osrm(`/nearest/v1/driving/${h.lng},${h.lat}?number=40`)
  const all = j.waypoints as { location: LngLat; distance: number }[]
  const reach = h.approx ? REACH_APPROX_M : REACH_M
  const close = all.filter((w, i) => i === 0 || w.distance <= reach).map((w) => w.location)
  // The nearest few are often all on one carriageway, so keep the nearest, then whichever
  // remaining point is furthest from those already kept.
  const apart = (a: LngLat, b: LngLat) => km({ lng: a[0], lat: a[1] }, { lng: b[0], lat: b[1] })
  const kept = [close[0]]
  while (kept.length < MAX_OPTIONS) {
    const next = close.map((p) => ({ p, d: Math.min(...kept.map((k) => apart(k, p))) })).reduce((a, b) => (b.d > a.d ? b : a))
    if (next.d < 0.008) break
    kept.push(next.p)
  }
  nearby.set(id, kept)
  return kept
}

/** One point per stop, chosen so the whole trip is shortest. */
async function choose(stops: string[]): Promise<LngLat[]> {
  // Same order both ways, so one distance table answers both directions.
  const ids = [...stops].sort()
  const options: Record<string, { p: LngLat; n: number }[]> = {}
  let count = 0
  for (const id of ids) options[id] = (await roadsNear(id)).map((p) => ({ p, n: count++ }))
  const j = await osrm(`/table/v1/driving/${str(ids.flatMap((id) => options[id].map((o) => o.p)))}?annotations=distance`)
  const d = j.distances as (number | null)[][]

  let best = options[stops[0]].map((o) => ({ cost: 0, at: o.n, path: [o.p] }))
  for (const id of stops.slice(1)) {
    best = options[id].map((o) => {
      let top = { cost: Infinity, at: o.n, path: [] as LngLat[] }
      for (const x of best) {
        const cost = x.cost + (d[x.at][o.n] ?? Infinity)
        if (cost < top.cost) top = { cost, at: o.n, path: [...x.path, o.p] }
      }
      return top
    })
  }
  return best.reduce((x, y) => (y.cost < x.cost ? y : x)).path
}

async function segments(stops: string[]): Promise<LineSegment[]> {
  const points = await choose(stops)
  const j = await osrm(`/route/v1/driving/${str(points)}?overview=false&steps=true&geometries=geojson`)
  return j.routes[0].legs.map((leg: { distance: number; steps: { name: string; ref?: string; distance: number; geometry: { coordinates: LngLat[] } }[] }) => {
    const line: [number, number][] = []
    for (const s of leg.steps)
      for (const [lng, lat] of s.geometry.coordinates) {
        const p: [number, number] = [+lat.toFixed(5), +lng.toFixed(5)]
        const last = line[line.length - 1]
        if (!last || last[0] !== p[0] || last[1] !== p[1]) line.push(p)
      }
    const roads: [string, number][] = []
    for (const s of leg.steps) {
      const name = s.name || s.ref || ""
      if (!name) continue
      const last = roads[roads.length - 1]
      if (last?.[0] === name) last[1] += Math.round(s.distance)
      else roads.push([name, Math.round(s.distance)])
    }
    return { km: +(leg.distance / 1000).toFixed(2), line, roads }
  })
}

/**
 * Some roads are only joined up in one direction in OpenStreetMap, which sends the other direction
 * miles round. Vehicles use the same road both ways, so borrow the good direction's path.
 */
function evenOut(a: LineSegment[], b: LineSegment[]): LineSegment[] {
  return a.map((hop, i) => {
    const other = b[b.length - 1 - i]
    if (hop.km <= other.km * 1.3 + 1) return hop
    return { km: other.km, line: [...other.line].reverse(), roads: [...other.roads].reverse() }
  })
}

const out: LineFile = {}
for (const c of CORRIDORS) {
  const there = await segments(c.stops)
  const back = await segments([...c.stops].reverse())
  out[c.id] = { stops: c.stops, there: evenOut(there, back), back: evenOut(back, there) }
  const crow = c.stops.slice(1).reduce((s, id, i) => s + km(HUB_MAP[c.stops[i]], HUB_MAP[id]), 0)
  const total = (x: LineSegment[]) => x.reduce((s, g) => s + g.km, 0).toFixed(1)
  for (const [way, ids] of [["there", c.stops], ["back", [...c.stops].reverse()]] as const)
    out[c.id][way].forEach((g, i) => {
      const d = km(HUB_MAP[ids[i]], HUB_MAP[ids[i + 1]])
      if (g.km > d * 1.6 + 1.5) console.log(`  check: ${ids[i]} → ${ids[i + 1]} is ${g.km} km by road, ${d.toFixed(1)} straight`)
    })
  console.log(`${c.name.padEnd(42)} straight ${crow.toFixed(1)} km, there ${total(out[c.id].there)}, back ${total(out[c.id].back)}`)
}
fs.writeFileSync(new URL("../public/data/lines.json", import.meta.url), JSON.stringify(out))
console.log("Wrote public/data/lines.json")

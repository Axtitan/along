import type { Leg } from "./types"

export interface LegRoute {
  line: [number, number][]
  /** Main roads in order (vehicle legs) */
  roads: string[]
  /** Turn-by-turn instructions (shown for walking legs) */
  turns: string[]
}

/** The road between two neighbouring stops */
export interface LineSegment {
  km: number
  line: [number, number][]
  /** Road names in order, with metres on each */
  roads: [string, number][]
}

/** public/data/lines.json, built by scripts/build-lines.ts */
export type LineFile = Record<string, { stops: string[]; there: LineSegment[]; back: LineSegment[] }>

let lines: Promise<LineFile | null> | null = null

function loadLines() {
  lines ??= fetch("/data/lines.json")
    .then((r) => (r.ok ? (r.json() as Promise<LineFile>) : null))
    .catch(() => null)
    .then((x) => {
      if (!x) lines = null // try again next time
      return x
    })
  return lines
}

/** Cut the ridden part out of a line's stored path. */
export function rideRoute(file: LineFile, ride: NonNullable<Leg["ride"]>): LegRoute | null {
  const l = file[ride.line]
  if (!l) return null
  const n = l.stops.length - 1
  const parts = ride.to > ride.from ? l.there.slice(ride.from, ride.to) : l.back.slice(n - ride.from, n - ride.to)
  if (!parts.length) return null
  const roads: [string, number][] = []
  for (const [name, m] of parts.flatMap((p) => p.roads)) {
    const last = roads[roads.length - 1]
    if (last?.[0] === name) last[1] += m
    else roads.push([name, m])
  }
  // Skip short link roads, then join what's left of the same road.
  const main = roads.filter(([, m]) => m >= 300).map(([name]) => name)
  return { line: parts.flatMap((p) => p.line), roads: main.filter((r, i) => r !== main[i - 1]), turns: [] }
}

const LS_KEY = "along-directions-cache-v4"
const LS_TTL = 7 * 24 * 60 * 60 * 1000
const MAX_ENTRIES = 150

type Entry = { data: LegRoute; ts: number }

function loadCache(): Map<string, Entry> {
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (!raw) return new Map()
    const now = Date.now()
    return new Map((JSON.parse(raw) as [string, Entry][]).filter(([, v]) => now - v.ts < LS_TTL))
  } catch {
    return new Map()
  }
}

let clientCache: Map<string, Entry> | null = null
const inflight = new Map<string, Promise<LegRoute>>()

function cache() {
  clientCache ??= loadCache()
  return clientCache
}

function saveCache() {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify([...cache()].slice(-MAX_ENTRIES)))
  } catch {}
}

function points(leg: Leg) {
  return [leg.coords[0], leg.coords[leg.coords.length - 1]]
}

function keyFor(leg: Leg) {
  const profile = leg.mode === "walk" ? "foot-walking" : "driving-car"
  return `${profile}:${points(leg).map((p) => `${p[0].toFixed(4)},${p[1].toFixed(4)}`).join(";")}`
}

/** Cached result if we already have it, without a network call. */
export function cachedLegRoute(leg: Leg): LegRoute | undefined {
  if (leg.ride) return undefined
  return cache().get(keyFor(leg))?.data
}

/** Road geometry, road names and turns for one leg; falls back to the straight line. */
export async function legRoute(leg: Leg): Promise<LegRoute> {
  const fallback: LegRoute = { line: leg.coords, roads: [], turns: [] }
  if (leg.ride) {
    const file = await loadLines()
    return (file && rideRoute(file, leg.ride)) ?? fallback
  }
  const pts = points(leg)
  if (pts.length < 2 || leg.distance < 60) return fallback
  const key = keyFor(leg)
  const hit = cache().get(key)
  if (hit) return hit.data
  const pending = inflight.get(key)
  if (pending) return pending

  const request = (async () => {
    try {
      const res = await fetch("/api/directions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          coordinates: pts.map((p) => [p[1], p[0]]),
          profile: leg.mode === "walk" ? "foot-walking" : "driving-car",
        }),
      })
      if (res.ok) {
        const data = await res.json()
        const geo = data.geometry?.coordinates as [number, number][] | undefined
        if (geo?.length) {
          const result: LegRoute = {
            line: geo.map((c) => [c[1], c[0]] as [number, number]),
            roads: data.roads ?? [],
            turns: data.turns ?? [],
          }
          cache().set(key, { data: result, ts: Date.now() })
          saveCache()
          return result
        }
      }
    } catch {}
    return fallback
  })()
  inflight.set(key, request)
  try {
    return await request
  } finally {
    inflight.delete(key)
  }
}

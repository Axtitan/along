import fs from "node:fs"
import { beforeAll, describe, expect, it } from "vitest"
import { CORRIDORS, HUBS, HUB_MAP } from "@/lib/network"
import { lineLeg, planJourneys } from "@/lib/router"
import { zoneOf } from "@/lib/zones"
import { inAbuja } from "@/lib/geo"
import type { Journey } from "@/lib/types"

const point = (p: [number, number]) => ({ lat: p[0], lng: p[1] })

describe("every pair of places", () => {
  // Start and finish a few streets away from the stops, as real trips do.
  const trips: { name: string; options: Journey[] }[] = []
  beforeAll(() => {
    for (const a of HUBS)
      for (const b of HUBS)
        if (a !== b)
          trips.push({
            name: `${a.name} → ${b.name}`,
            options: planJourneys(
              { name: "Start", lat: a.lat + 0.006, lng: a.lng + 0.004 },
              { name: "End", lat: b.lat - 0.005, lng: b.lng + 0.005 },
            ),
          })
  }, 120_000)
  const broken = (check: (j: Journey) => boolean) =>
    trips.filter((t) => t.options.some((j) => !check(j))).map((t) => t.name)

  it("never sends a keke or okada into the city centre", () => {
    expect(
      broken((j) =>
        j.legs
          .filter((l) => l.mode === "keke" || l.mode === "okada")
          .every((l) => [l.coords[0], l.coords[l.coords.length - 1]].every((p) => zoneOf(point(p)) !== "core")),
      ),
    ).toEqual([])
  })

  it("only uses okada in satellite towns", () => {
    expect(
      broken((j) =>
        j.legs
          .filter((l) => l.mode === "okada")
          .every((l) => [l.coords[0], l.coords[l.coords.length - 1]].every((p) => zoneOf(point(p)) === "satellite")),
      ),
    ).toEqual([])
  })

  it("never asks for a walk over 800 m", () => {
    expect(broken((j) => j.legs.every((l) => l.mode !== "walk" || l.distance <= 800))).toEqual([])
  })

  it("always offers something besides an app ride", () => {
    expect(trips.filter((t) => !t.options.some((j) => !j.modes.includes("ride"))).map((t) => t.name)).toEqual([])
  })

  it("never puts two cabs back to back", () => {
    expect(broken((j) => j.legs.every((l, i) => i === 0 || l.mode !== "taxi" || j.legs[i - 1].mode !== "taxi"))).toEqual([])
  })

  it("gives instructions, a time and a fare for every ride", () => {
    expect(
      broken((j) => j.legs.every((l) => l.details.length > 0 && l.time > 0 && (l.mode === "walk" || (l.fare?.[0] ?? 0) > 0))),
    ).toEqual([])
  })
})

describe("published fares", () => {
  const checks = CORRIDORS.flatMap((c) => (c.fareChecks ?? []).map((f) => ({ line: c.name, ...f })))

  it.each(checks)("$line: $from → $to is ₦$fare ($source)", ({ line, from, to, fare }) => {
    for (const [a, b] of [[from, to], [to, from]]) {
      const leg = lineLeg(line, a, b)
      expect(leg.fare![0]).toBeLessThanOrEqual(fare)
      expect(leg.fare![1]).toBeGreaterThanOrEqual(fare)
    }
  })

  it("names a dated source for every check", () => {
    for (const c of checks) expect(c.source).toMatch(/\b20\d\d\b/)
  })

  it("covers Kuje–Berger, ₦1,500 with one change (Nigerian Observer/NAN, 13 Mar 2026)", () => {
    const [best] = planJourneys(HUB_MAP.kuje, HUB_MAP.berger)
    expect(best.fare[0]).toBeLessThanOrEqual(1500)
    expect(best.fare[1]).toBeGreaterThanOrEqual(1500)
  })
})

describe("network data", () => {
  it("only uses stops that exist, inside the Abuja area", () => {
    for (const c of CORRIDORS) for (const id of c.stops) expect(HUB_MAP[id], `${c.name}: ${id}`).toBeDefined()
    for (const h of HUBS) expect(inAbuja(h), h.name).toBe(true)
  })

  it("has unique stop ids and puts fare checks on stops of their own line", () => {
    expect(new Set(HUBS.map((h) => h.id)).size).toBe(HUBS.length)
    for (const c of CORRIDORS)
      for (const f of c.fareChecks ?? []) expect(c.stops, c.name).toEqual(expect.arrayContaining([f.from, f.to]))
  })

  it("tells riders to ask when the exact stop isn't confirmed", () => {
    const [j] = planJourneys(HUB_MAP.kubwa, HUB_MAP.berger)
    expect(HUB_MAP.kubwa.approx).toBe(true)
    expect(j.legs[0].details[0]).toContain("don't have the exact spot")
  })

  it("lists every unconfirmed stop in docs/field-check.md", () => {
    const doc = fs.readFileSync(new URL("../docs/field-check.md", import.meta.url), "utf8")
    for (const h of HUBS.filter((h) => h.approx)) expect(doc, h.name).toContain(`| ${h.name} |`)
  })
})

import fs from "node:fs"
import { describe, expect, it } from "vitest"
import { CORRIDORS, HUB_MAP } from "@/lib/network"
import { km } from "@/lib/geo"
import { rideRoute, type LineFile } from "@/lib/directions"
import { lineLeg } from "@/lib/router"

const file = JSON.parse(fs.readFileSync(new URL("../public/data/lines.json", import.meta.url), "utf8")) as LineFile
const at = (p: [number, number]) => ({ lat: p[0], lng: p[1] })

describe("stored line paths", () => {
  it("match lib/network.ts (if not, run npm run build:lines)", () => {
    expect(Object.keys(file).sort()).toEqual(CORRIDORS.map((c) => c.id).sort())
    for (const c of CORRIDORS) expect(file[c.id].stops, c.name).toEqual(c.stops)
  })

  it.each(CORRIDORS)("$name starts and ends every hop at the right stops", (c) => {
    for (const ids of [c.stops, [...c.stops].reverse()]) {
      const hops = ids === c.stops ? file[c.id].there : file[c.id].back
      expect(hops).toHaveLength(ids.length - 1)
      hops.forEach((hop, i) => {
        expect(km(at(hop.line[0]), HUB_MAP[ids[i]]), `leaves ${ids[i]}`).toBeLessThan(0.35)
        expect(km(at(hop.line[hop.line.length - 1]), HUB_MAP[ids[i + 1]]), `reaches ${ids[i + 1]}`).toBeLessThan(0.35)
      })
    }
  })

  it.each(CORRIDORS)("$name doesn't loop round to reach a stop", (c) => {
    for (const way of ["there", "back"] as const) {
      const total = file[c.id][way].reduce((s, h) => s + h.km, 0)
      const crow = c.stops.slice(1).reduce((s, id, i) => s + km(HUB_MAP[c.stops[i]], HUB_MAP[id]), 0)
      expect(total, way).toBeLessThan(crow * 1.6 + 2)
    }
  })
})

describe("rideRoute", () => {
  it("cuts out just the part that's ridden, either way", () => {
    const there = rideRoute(file, lineLeg("Kubwa Expressway", "mabushi", "kubwa").ride!)!
    const back = rideRoute(file, lineLeg("Kubwa Expressway", "kubwa", "mabushi").ride!)!
    for (const [r, from, to] of [[there, "mabushi", "kubwa"], [back, "kubwa", "mabushi"]] as const) {
      expect(km(at(r.line[0]), HUB_MAP[from])).toBeLessThan(0.35)
      expect(km(at(r.line[r.line.length - 1]), HUB_MAP[to])).toBeLessThan(0.35)
      expect(r.roads).toContain("Murtala Mohammed Expressway")
    }
  })
})

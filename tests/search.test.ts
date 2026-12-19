import fs from "node:fs"
import { beforeAll, describe, expect, it, vi } from "vitest"
import { loadPlaceIndex, searchLocal } from "@/lib/places"

const near = { lat: 9.06, lng: 7.46 }

beforeAll(async () => {
  const data = fs.readFileSync(new URL("../public/data/abuja-places.json", import.meta.url), "utf8")
  vi.stubGlobal("fetch", async () => new Response(data))
  await loadPlaceIndex()
})

describe("place search", () => {
  it.each([
    ["jabi laek", "Jabi Lake Mall"],
    ["natinal hosp", "National Hospital"],
    ["sherat", "Sheraton Abuja Hotel"],
    ["kuwba", "Kubwa"],
    ["maraba", "Mararaba"],
    ["transcop hilton", "Transcorp Hilton"],
    ["wusemarket", "Wuse Market"],
    ["isiyaku isma", "Isiyaku Ismaila Crescent"],
    ["gwarinpa 3rd ave", "3rd Avenue, Gwarinpa"],
  ])("%s finds %s", (typed, expected) => {
    expect(searchLocal(typed, near, 3).map((r) => r.name).join(" | ")).toContain(expected)
  })

  it("suggests from the first letter", () => {
    expect(searchLocal("j", near).length).toBeGreaterThan(0)
  })

  it("doesn't invent matches for nonsense", () => {
    expect(searchLocal("zxqvvk", near)).toEqual([])
  })
})

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const { put } = vi.hoisted(() => ({ put: vi.fn() }))
vi.mock("@vercel/blob", () => ({ put }))

import { POST } from "@/app/api/report/route"
import { flushReports, parseReport, ridesFor, submitReport } from "@/lib/reports"
import { planJourneys } from "@/lib/router"

const good = { id: "abcdef12-3456", issue: "wrong_fare", details: " ₦1,200 now ", rides: ["Line: A → B"], at: "2026-12-19T10:00:00.000Z" }

describe("parseReport", () => {
  it("cleans a valid report and drops unknown fields", () => {
    expect(parseReport({ ...good, phone: "0800" })).toEqual({ ...good, details: "₦1,200 now" })
  })
  it.each([null, "x", {}, { ...good, issue: "other" }, { ...good, id: "../../x" }, { ...good, at: "soon" }])("rejects %j", (x) => {
    expect(parseReport(x)).toBeNull()
  })
  it("limits how much text it keeps", () => {
    const r = parseReport({ ...good, details: "a".repeat(5000), rides: Array(50).fill("b".repeat(500)) })!
    expect(r.details).toHaveLength(1000)
    expect(r.rides).toHaveLength(6)
    expect(r.rides[0]).toHaveLength(160)
  })
})

describe("ridesFor", () => {
  it("describes the lines without the person's start or destination", () => {
    const [j] = planJourneys({ name: "My house", lat: 9.1574, lng: 7.341 }, { name: "My office", lat: 9.0631, lng: 7.4981 })
    const rides = ridesFor(j)
    expect(rides.length).toBeGreaterThan(0)
    expect(rides.join()).not.toMatch(/My (house|office)/)
    // Even when a line ride is the first or last leg and carries the person's own place names
    const [k] = planJourneys({ name: "My house", lat: 9.0671, lng: 7.4543 }, { name: "My office", lat: 9.1192, lng: 7.4059 })
    expect(ridesFor(k).join()).toMatch(/Berger Junction → Gwarinpa/)
    expect(ridesFor(k).join()).not.toMatch(/My (house|office)/)
  })
})

describe("POST /api/report", () => {
  const post = (body: string, ip = "1.1.1.1") =>
    POST(new NextRequest("http://localhost/api/report", { method: "POST", body, headers: { "x-forwarded-for": ip } }))

  beforeEach(() => {
    vi.stubEnv("BLOB_STORE_ID", "store_test")
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "")
    put.mockReset().mockResolvedValue({})
  })
  afterEach(() => vi.unstubAllEnvs())

  it("saves privately, under the report's own id", async () => {
    expect((await post(JSON.stringify(good))).status).toBe(200)
    const [path, body, options] = put.mock.calls[0]
    expect(path).toMatch(/^reports\/\d{4}-\d\d\/abcdef12-3456\.json$/)
    expect(JSON.parse(body)).toMatchObject({ issue: "wrong_fare", details: "₦1,200 now" })
    expect(options).toMatchObject({ access: "private", allowOverwrite: true })
  })
  it("says so when no store is connected", async () => {
    vi.stubEnv("BLOB_STORE_ID", "")
    expect((await post(JSON.stringify(good))).status).toBe(503)
    expect(put).not.toHaveBeenCalled()
  })
  it.each(["not json", "{}", JSON.stringify({ ...good, details: "a".repeat(9000) })])("rejects bad input", async (body) => {
    expect((await post(body)).status).toBe(400)
  })
  it("reports a storage failure", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    put.mockRejectedValue(new Error("down"))
    expect((await post(JSON.stringify(good))).status).toBe(502)
  })
  it("slows down floods", async () => {
    let last = 0
    for (let i = 0; i < 21; i++) last = (await post(JSON.stringify(good), "9.9.9.9")).status
    expect(last).toBe(429)
  })
})

describe("sending from the phone", () => {
  const store = new Map<string, string>()
  const queued = () => JSON.parse(store.get("along-report-queue") ?? "[]").length
  const draft = { issue: "stop_moved" as const, details: "", rides: [] }

  beforeEach(() => {
    store.clear()
    vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) })
  })
  afterEach(() => vi.unstubAllGlobals())

  it("clears the queue once the server has the report", async () => {
    vi.stubGlobal("fetch", async () => new Response("{}", { status: 200 }))
    expect(await submitReport(draft)).toBe(true)
    expect(queued()).toBe(0)
  })
  it("keeps the report when the server can't take it, then sends it later", async () => {
    vi.stubGlobal("fetch", async () => new Response("{}", { status: 503 }))
    expect(await submitReport(draft)).toBe(false)
    expect(queued()).toBe(1)
    vi.stubGlobal("fetch", async () => new Response("{}", { status: 200 }))
    await flushReports()
    expect(queued()).toBe(0)
  })
  it("keeps the report when offline", async () => {
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("offline")
    })
    expect(await submitReport(draft)).toBe(false)
    expect(queued()).toBe(1)
  })
})

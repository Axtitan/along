import type { Journey } from "./types"

/** Issue reports: shared shape and validation, plus the on-device queue that sends them. */

export const ISSUES = [
  { value: "wrong_fare", label: "Fare is wrong" },
  { value: "no_keke", label: "Keke / okada not allowed here" },
  { value: "stop_moved", label: "Stop or park has moved" },
  { value: "route_changed", label: "Vehicles don't run this way" },
] as const

export interface Report {
  /** Made on the phone, so a retry overwrites instead of creating a duplicate */
  id: string
  issue: (typeof ISSUES)[number]["value"]
  details: string
  /** The lines of the route on screen, e.g. "Kubwa Expressway: Kubwa Junction → Mabushi, ₦800–1,150" */
  rides: string[]
  at: string
}

const MAX_DETAILS = 1000
const MAX_RIDES = 6

/** Returns a clean report, or null if it isn't one. Unknown fields are dropped. */
export function parseReport(x: unknown): Report | null {
  if (!x || typeof x !== "object") return null
  const r = x as Record<string, unknown>
  if (typeof r.id !== "string" || !/^[a-z0-9-]{8,40}$/.test(r.id)) return null
  const issue = ISSUES.find((i) => i.value === r.issue)?.value
  if (!issue) return null
  const at = typeof r.at === "string" ? new Date(r.at) : new Date(NaN)
  if (Number.isNaN(at.getTime())) return null
  return {
    id: r.id,
    issue,
    details: typeof r.details === "string" ? r.details.trim().slice(0, MAX_DETAILS) : "",
    rides: Array.isArray(r.rides)
      ? r.rides
          .filter((v): v is string => typeof v === "string")
          .slice(0, MAX_RIDES)
          .map((v) => v.slice(0, 160))
      : [],
    at: at.toISOString(),
  }
}

/**
 * Only the bus/cab lines of a route. Where the person started and is going is left out:
 * it could be their home.
 */
export function ridesFor(journey: Journey | undefined): string[] {
  return (journey?.legs ?? [])
    .filter((l) => l.corridor)
    .map((l) => `${l.corridor}: ${l.boardName} → ${l.dropName}${l.fare ? `, ₦${l.fare[0]}–${l.fare[1]}` : ""}`)
}

/* ------------------------------- sending ------------------------------- */

const QUEUE_KEY = "along-report-queue"

function readQueue(): Report[] {
  try {
    const list = JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]")
    return Array.isArray(list) ? list.map(parseReport).filter((r): r is Report => !!r) : []
  } catch {
    return []
  }
}

function writeQueue(list: Report[]) {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(list.slice(-50)))
  } catch {}
}

let flushing: Promise<void> | null = null

/** Send everything waiting on this phone. Reports stay queued until the server confirms them. */
export function flushReports(): Promise<void> {
  flushing ??= (async () => {
    for (const r of readQueue()) {
      const res = await fetch("/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(r),
      }).catch(() => null)
      // 400 means it can never be accepted; anything else is worth another try later.
      if (res?.ok || res?.status === 400) writeQueue(readQueue().filter((q) => q.id !== r.id))
      else break
    }
  })().finally(() => {
    flushing = null
  })
  return flushing
}

/** Queue a report and try to send it. Resolves true once the server has it. */
export async function submitReport(r: Omit<Report, "id" | "at">): Promise<boolean> {
  const id = typeof crypto.randomUUID === "function" ? crypto.randomUUID() : `r-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  // Wait out a send already in progress so it can't miss this report.
  await flushing
  writeQueue([...readQueue(), { ...r, id, at: new Date().toISOString() }])
  await flushReports()
  return !readQueue().some((q) => q.id === id)
}

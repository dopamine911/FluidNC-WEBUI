import { describe, expect, test } from "vite-plus/test"
import { formatDuration, remainingMs, updateJob, type Job } from "./jobProgress"

const at = (percent: number) => ({ processed: String(percent), name: "/sd/parts/plate.nc" })
type Report = [seconds: number, sd: object, state?: string]
// the page has just opened: no report before the first one
const joined = (...reports: Report[]) =>
    reports.reduce<Job | null | undefined>(
        (job, [s, sd, state = "Run"]) => updateJob(job, sd, state, s * 1000),
        undefined
    )
// the page was already open, with no job running
const run = (...reports: Report[]) => joined([0, {}, "Idle"], ...reports)
const left = (job: Job | null | undefined) => (job ? remainingMs(job) : "no job")

describe("updateJob", () => {
    test("no job without an SD field", () => {
        expect(run([0, {}, "Run"])).toBeNull()
    })

    test("a job seen from the start has a start time and the bare file name, even if the first report is late", () => {
        expect(run([5, at(23)], [6, at(25)])).toMatchObject({ name: "plate.nc", percent: 25, startedAt: 5000 })
    })

    test("a job already running when the page opens has no start time", () => {
        expect(joined([0, at(40)])?.startedAt).toBeUndefined()
        expect(joined([3, at(0.5)])?.startedAt).toBe(3000)
    })

    test("stays, finishing, while the last moves run after the file is sent, and ends when idle", () => {
        const sent: Report[] = [
            [0, at(0)],
            [10, at(99)],
            [11, { sent: true }],
            [12, {}, "Run"],
        ]
        expect(run(...sent)).toMatchObject({ percent: 100, finishing: true })
        expect(run(...sent, [13, {}, "Idle"])).toBeNull()
    })

    test("a macro in the middle of the file does not end or restart the job", () => {
        expect(run([0, at(0)], [10, at(20)], [11, {}, "Run"], [12, at(21)])).toMatchObject({
            percent: 21,
            startedAt: 0,
            activeMs: 12000,
        })
    })

    test("an alarm ends the job", () => {
        expect(run([0, at(0)], [10, at(20)], [11, {}, "Alarm"])).toBeNull()
    })

    test("the same file run again, or another file, is a new job", () => {
        expect(run([0, at(0)], [10, at(80)], [20, at(0)])).toMatchObject({ percent: 0, startedAt: 20000 })
        expect(run([0, at(50)], [10, { processed: "60", name: "/sd/b.nc" }])).toMatchObject({ name: "b.nc" })
    })
})

describe("remainingMs", () => {
    test("adds back what was read ahead of the motion", () => {
        // 20% read at once, then 1% per second: 100 s in all
        expect(left(run([0, at(20)], [5, at(25)], [15, at(35)]))).toBe(85000)
    })

    test("time in Hold does not count", () => {
        const job = run([0, at(0)], [5, at(5)], [15, at(15)], [16, at(15), "Hold"], [600, at(15), "Hold"])
        expect(left(job)).toBe(85000)
    })

    test("uses only the measured speed when joined in the middle", () => {
        expect(left(joined([0, at(50)], [5, at(55)], [15, at(65)]))).toBe(35000)
    })

    test("counts down while the last moves run without SD reports", () => {
        const reports: Report[] = [
            [0, at(20)],
            [5, at(25)],
            [79, at(99)],
        ]
        expect(left(run(...reports))).toBe(21000)
        expect(left(run(...reports, [89, {}]))).toBe(11000)
        expect(left(run(...reports, [200, {}]))).toBe(0)
    })

    test("no estimate in the first seconds, without progress, or when finishing", () => {
        expect(left(run([0, at(0)], [6, at(10)], [8, at(12)]))).toBeUndefined()
        expect(left(run([0, at(10)], [6, at(10)], [60, at(10)]))).toBeUndefined()
        expect(left(run([0, at(0)], [6, at(6)], [60, at(100)]))).toBeUndefined()
    })
})

test("formatDuration", () => {
    expect([7000, 754000, 3723000, 59600].map(formatDuration)).toEqual(["0:07", "12:34", "1:02:03", "1:00"])
})

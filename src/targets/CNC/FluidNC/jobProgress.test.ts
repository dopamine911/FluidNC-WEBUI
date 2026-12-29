import { describe, expect, test } from "vite-plus/test"
import { formatDuration, isJobFile, remainingMs, updateJob, type Job } from "./jobProgress"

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

describe("isJobFile", () => {
    test("compares the whole path, not only the name", () => {
        const job = joined([0, at(40)])
        expect(isJobFile(job, "/parts/plate.nc")).toBe(true)
        expect(isJobFile(job, "/plate.nc")).toBe(false)
        expect(isJobFile(null, "/parts/plate.nc")).toBe(false)
    })

    test("a path without a drive or slash is in the top folder", () => {
        expect(isJobFile(joined([0, { processed: "1", name: "plate.nc" }]), "/plate.nc")).toBe(true)
    })

    test("the simulator names its drives native_sd and native_localfs, without a slash in front", () => {
        const isRunning = (name: string, path: string) => isJobFile(joined([0, { processed: "1", name }]), path)
        expect(isRunning("native_sd/parts/plate.nc", "/parts/plate.nc")).toBe(true)
        expect(isRunning("native_localfs/plate.nc", "/plate.nc")).toBe(true)
        // a folder of that name on a board stays part of the path
        expect(isRunning("/sd/native_sd/plate.nc", "/native_sd/plate.nc")).toBe(true)
        expect(isRunning("/sd/native_sd/plate.nc", "/plate.nc")).toBe(false)
    })
})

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
            [11, { sent: true, name: "plate.nc" }],
            [12, {}, "Run"],
        ]
        expect(run(...sent)).toMatchObject({ percent: 100, finishing: true })
        expect(run(...sent, [13, {}, "Idle"])).toBeNull()
    })

    test("a file is read when its report disappears before the last moves, and keeps its percent", () => {
        const short: Report[] = [
            [0, at(20)],
            [1, {}, "Run"],
        ]
        expect(run(...short.slice(0, 1))).toMatchObject({ isRead: false })
        expect(run(...short)).toMatchObject({ isRead: true, percent: 20 })
        expect(run(...short, [2, {}, "Hold"])).toMatchObject({ isRead: true })
        expect(run([0, at(20)], [1, { sent: true, name: "plate.nc" }])).toMatchObject({ isRead: true })
    })

    test("a file is not read while a macro or file called from it runs, starts or ends", () => {
        const calling: Report[] = [
            [0, at(20)],
            [1, { status: "starting" }],
        ]
        expect(run(...calling)).toMatchObject({ isRead: false, percent: 20 })
        expect(run(...calling, [2, { processed: "50", name: "macro0" }])).toMatchObject({ isRead: false })
        expect(run(...calling, [3, { sent: true, name: "macro0" }])).toMatchObject({ isRead: false })
    })

    test("a macro called from the file keeps the job's name, percent and start", () => {
        const macro: Report[] = [
            [0, at(0)],
            [10, at(20)],
            [11, { processed: "50", name: "macro0" }],
            [14, { sent: true, name: "macro0" }],
        ]
        expect(run(...macro)).toMatchObject({ name: "plate.nc", percent: 20, startedAt: 0, finishing: false })
        expect(run(...macro, [15, at(21)])).toMatchObject({ name: "plate.nc", percent: 21, startedAt: 0 })
    })

    test("a loop that jumps back in the file does not restart the job or the bar", () => {
        const job = run([0, at(0)], [10, at(40)], [20, at(100)], [21, at(30)])
        expect(job).toMatchObject({ percent: 100, startedAt: 0, finishing: false, loops: true })
        expect(left(run([0, at(0)], [6, at(10)], [30, at(40)], [31, at(20)], [60, at(45)]))).toBeUndefined()
    })

    test("a page opened during a macro switches to the file when it continues", () => {
        expect(joined([0, { processed: "50", name: "macro0" }], [5, at(30)])).toMatchObject({ name: "plate.nc" })
    })

    test("a page opened during a macro does not take the macro's end for the start of the file", () => {
        const macro: Report[] = [
            [0, { processed: "50", name: "macro0" }],
            [3, { processed: "100", name: "macro0" }],
        ]
        const job = joined(...macro, [4, at(73)], [10, at(74)], [20, at(84)])
        expect(job).toMatchObject({ name: "plate.nc", startedAt: undefined })
        expect(left(job)).toBe(16000)
    })

    test("a page opened before the file calls another one does not take either for a new job", () => {
        const sub = (percent: number) => ({ processed: String(percent), name: "/sd/sub.nc" })
        const calling: Report[] = [
            [0, at(40)],
            [5, sub(0.5)],
        ]
        expect(joined(...calling, [8, sub(100)], [9, at(50)])).toMatchObject({ name: "plate.nc", startedAt: undefined })
        // the called file's last report can be missed
        expect(joined(...calling, [9, at(50)])).toMatchObject({ name: "plate.nc", startedAt: undefined })
    })

    test("an alarm ends the job", () => {
        expect(run([0, at(0)], [10, at(20)], [11, {}, "Alarm"])).toBeNull()
    })

    test("after the job has ended, the same or another file is a new job", () => {
        const again = run([0, at(0)], [10, at(80)], [19, {}, "Idle"], [20, at(0)])
        expect(again).toMatchObject({ percent: 0, startedAt: 20000 })
        const other = run([0, at(50)], [9, at(100)], [10, { processed: "6", name: "/sd/b.nc" }])
        expect(other).toMatchObject({ name: "b.nc", percent: 6, startedAt: 10000 })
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

    test("leaves the time of a called macro out of the speed", () => {
        const macro = { processed: "50", name: "macro0" }
        const job = run([0, at(0)], [5, at(5)], [15, at(15)], [16, macro], [99, macro], [99, at(15)], [109, at(25)])
        expect(left(job)).toBe(75000)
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

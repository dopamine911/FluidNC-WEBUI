import { describe, expect, test } from "vite-plus/test"
import { parseGcode } from "./parseGcode"
import { findToolIndex, followTool, placeOnMove, trackJob, type Progress, type Tracked } from "./toolPosition"

// two rows, the same at two depths
const code = "G0 X0 Y0 Z0\nG1 Z-1\nX10\nY5\nX0\nY0\nZ-2\nX10\nY5\nX0\n"

describe("findToolIndex", () => {
    test("the tool is behind what FluidNC has read", async () => {
        const path = await parseGcode(code)
        // all is read, and the tool is still in the first row
        expect(findToolIndex(path, 100, [4, 0, -1])).toBe(2)
        expect(findToolIndex(path, 100, [4, 5, -2])).toBe(9)
    })

    test("the depth tells two passes over the same place apart", async () => {
        const path = await parseGcode(code)
        expect(findToolIndex(path, 100, [10, 2, -1])).toBe(3)
        expect(findToolIndex(path, 100, [10, 2, -2])).toBe(8)
    })

    test("what is not read yet cannot be done", async () => {
        const path = await parseGcode(code)
        expect(findToolIndex(path, 30, [4, 5, -2])).toBeLessThan(5)
    })

    test("a line that is cut twice is not done before the tool is there the second time", async () => {
        const path = await parseGcode("G0 X0 Y0 Z0\nG1 X20 Y20\nX0 Y0\nX20 Y20\n")
        expect(findToolIndex(path, 100, [9, 9, 0])).toBe(1)
        // the steps of the motors, not exactly on the line
        expect(findToolIndex(path, 100, [9.005, 8.998, 0], 1)).toBe(1)
        expect(findToolIndex(path, 100, [9, 9, 0], 2)).toBe(2)
        expect(findToolIndex(path, 100, [9, 9, 0], 3)).toBe(3)
    })

    test("where the path crosses itself, the tool stays on its line", async () => {
        const path = await parseGcode("G0 X0 Y0 Z0\nG1 X20\nY10\nX10\nY-10\n")
        // slightly off its own line, exactly on the one that crosses it
        expect(findToolIndex(path, 100, [10, 0.004, 0], 1)).toBe(1)
        expect(findToolIndex(path, 100, [10, -5, 0], 3)).toBe(4)
    })

    test("a tool that is not on the path has done nothing more", async () => {
        const path = await parseGcode(code)
        expect(findToolIndex(path, 100, [40, 30, -1], 3)).toBe(3)
        expect(findToolIndex(path, 100, [40, 30, -1])).toBe(0)
    })

    test("still follows when the height is off, as after a tool change", async () => {
        const path = await parseGcode(code)
        expect(findToolIndex(path, 100, [4, 5, 12], 3)).toBe(4)
    })

    test("an arc is followed while it is the last line read, however FluidNC rounds the percentage", async () => {
        const circles = [20, 17, 14, 11, 8].map((radius) => `G0 X${radius} Y0\nG2 X${radius} Y0 I-${radius} J0 F300\n`)
        const text = `G90 G21\n${circles.join("")}`
        const path = await parseGcode(text)
        let end = "G90 G21\n".length
        for (const [i, radius] of [20, 17, 14, 11, 8].entries()) {
            end += circles[i]?.length ?? 0
            const reported = Number(((100 * end) / text.length).toFixed(2))
            // three quarters of the way round
            const index = findToolIndex(path, reported, [0, radius, 0])
            // to the end of the short line that the tool is on
            expect(Math.hypot(path.x[index] ?? NaN, (path.y[index] ?? NaN) - radius)).toBeLessThan(2)
        }
    })

    test("an empty path", async () => {
        expect(findToolIndex(await parseGcode(""), 50, [0, 0, 0])).toBe(0)
    })
})

describe("followTool", () => {
    // a square; the last side ends where the first one starts
    const square = "G0 X0 Y0\nG1 X20\nY20\nX0\nY0\n"
    const follow = async (...places: [number, number][]): Promise<number[]> => {
        const path = await parseGcode(square)
        let progress: Progress | undefined
        return places.map(([x, y]) => {
            progress = followTool(path, 100, [x, y, 0], progress)
            return progress.index
        })
    }

    test("nothing is done on the way to the start, even along the last line", async () => {
        expect(await follow([0, 19], [0, 19], [0, 12], [0, 3], [0, 0], [6, 0], [20, 5])).toEqual([0, 0, 0, 0, 1, 1, 2])
    })

    test("notices that the start was passed between two reports", async () => {
        expect(await follow([0, 19], [0, 3], [9, 0])).toEqual([0, 0, 1])
    })

    test("back at the start, the job is not at its beginning again", async () => {
        expect(await follow([0, 0], [15, 0], [20, 15], [5, 20], [0, 8], [0, 0])).toEqual([1, 1, 2, 3, 4, 4])
    })
})

describe("trackJob", () => {
    // the same line there and back, three times
    const passes = `G0 X0 Y0\n${"G1 X20\nX0\n".repeat(3)}`
    const job = (seconds: number, change = {}) => ({
        startedAt: 0,
        lastSeen: seconds * 1000,
        percent: 100,
        isRead: true,
        loops: false,
        ...change,
    })
    type Report = [seconds: number, x: number, change?: object]
    const track = async (code: string, ...reports: Report[]): Promise<(number | undefined)[]> => {
        const path = await parseGcode(code)
        let tracked: Tracked | undefined
        return reports.map(([seconds, x, change]) => {
            tracked = trackJob(tracked, path, job(seconds, change), [x, 0, 0])
            return tracked?.progress.index
        })
    }

    test("follows each pass from the start of the job", async () => {
        const reports: Report[] = [0, 10, 20, 10, 0, 10, 20].map((x, i) => [i, x])
        expect(await track(passes, ...reports)).toEqual([1, 1, 1, 2, 2, 3, 3])
    })

    test("notices a slow way back over the same line", async () => {
        const reports: Report[] = [0, 20, 19.94, 19.88, 19.82].map((x, i) => [i, x])
        expect(await track(passes, ...reports)).toEqual([1, 1, 1, 2, 2])
    })

    test("a job that is first seen when it is under way does not wait for the start, and takes the latest pass", async () => {
        expect(await track(passes, [60, 10], [61, 5])).toEqual([6, 6])
        // the page was opened during the job
        expect(await track(passes, [0, 10, { startedAt: undefined }])).toEqual([6])
    })

    test("so it does after a time without reports", async () => {
        expect(await track(passes, [0, 0], [1, 10], [2, 15], [30, 10])).toEqual([1, 1, 1, 6])
        // on the way to the start when they stopped
        expect(await track(passes, [0, -30], [1, -20], [30, 10])).toEqual([0, 0, 6])
    })

    test("another run of the file starts from the beginning", async () => {
        const again = { startedAt: 9000 }
        expect(await track(passes, [0, 0], [1, 10], [2, 20], [3, 10], [9, 10, again], [10, 0, again])).toEqual([
            1, 1, 1, 2, 0, 1,
        ])
    })

    test("a loop, or a tool at an unknown place, changes nothing", async () => {
        expect(await track(passes, [0, 0], [1, 10], [2, 10, { loops: true }], [3, NaN])).toEqual([1, 1, 1, 1])
        expect(await track(passes, [0, 0, { loops: true }])).toEqual([undefined])
    })

    test("what is not read yet cannot be done", async () => {
        const change = { percent: 45, isRead: false }
        expect(await track(passes, [60, 10, change])).toEqual([2])
    })
})

describe("placeOnMove", () => {
    test("follows the tool along the move, but not when the tool is elsewhere", async () => {
        const path = await parseGcode(code)
        // X0 to X10 at Y0
        expect(placeOnMove(path, 2, [4, 0, -1])).toEqual([4, 0])
        expect(placeOnMove(path, 2, [4, 0.01, -1])).toEqual([4, 0])
        expect(placeOnMove(path, 2, [4, 30, -1])).toBeUndefined()
        expect(placeOnMove(path, 2, [50, 0, -1])).toBeUndefined()
    })

    test("a move that only goes down stays at its place", async () => {
        expect(placeOnMove(await parseGcode(code), 6, [0, 0, -1.5])).toEqual([0, 0])
    })
})

import { describe, expect, test } from "vite-plus/test"
import { parseGcode } from "./parseGcode"
import { findToolIndex, followTool, placeOnMove, type Progress } from "./toolPosition"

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

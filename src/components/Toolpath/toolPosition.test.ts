import { describe, expect, test } from "vite-plus/test"
import { parseGcode } from "./parseGcode"
import { findToolIndex } from "./toolPosition"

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

    test("an empty path", async () => {
        expect(findToolIndex(await parseGcode(""), 50, [0, 0, 0])).toBe(0)
    })
})

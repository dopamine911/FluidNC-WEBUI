import { describe, expect, test } from "vite-plus/test"
import { moveKind, parseGcode } from "./parseGcode"
import type { Toolpath } from "./parseGcode"

const round = (value: number) => Math.round(value * 1000) / 1000 + 0
const pointsOf = ({ count, x, y, kind }: Toolpath) =>
    Array.from({ length: count }, (_, i) => [round(x[i] ?? NaN), round(y[i] ?? NaN), kind[i]])
const { none, rapid, cut } = moveKind

describe("parseGcode", () => {
    test("rapids and cuts, modal codes, comments, line numbers and lower case", async () => {
        const path = await parseGcode(
            "%\n(part 1)\nN10 g21 g90\nG0 X10 Y5 ; there\nZ-1\nN40 G1X20F100\nY7.5\nM30\nX99\n"
        )
        expect(pointsOf(path)).toEqual([
            [10, 5, none],
            [10, 5, rapid],
            [20, 5, cut],
            [20, 7.5, cut],
        ])
        expect(path.isPartial).toBe(false)
        expect(path.cuts).toEqual({ x: { min: 10, max: 20 }, y: { min: 5, max: 7.5 }, z: { min: -1, max: -1 } })
    })

    test("inches and relative moves", async () => {
        const path = await parseGcode("G20 G90 G0 X1 Y0\nG91 G1 X1\nX1 Y-1")
        expect(pointsOf(path).slice(1)).toEqual([
            [50.8, 0, cut],
            [76.2, -25.4, cut],
        ])
    })

    test("where the tool comes from is not known: nothing is drawn until the file names a place", async () => {
        expect(pointsOf(await parseGcode("G1 X10\nY10\nX0"))).toEqual([
            [10, 10, none],
            [0, 10, cut],
        ])
    })

    test("arcs stay on their circle and end where the file says", async () => {
        for (const [code, low, high] of [
            ["G2 X10 Y0 I5 J0", 0, 5],
            ["G3 X10 Y0 I5 J0", -5, 0],
            ["G2 X10 Y0 R5", 0, 5],
        ] as const) {
            const path = await parseGcode(`G0 X0 Y0\n${code}`)
            const points = pointsOf(path)
            expect(points.at(-1)).toEqual([10, 0, cut])
            for (const [x = 0, y = 0] of points) expect(Math.hypot(x - 5, y)).toBeCloseTo(5, 2)
            expect(path.travel.y?.min).toBeCloseTo(low, 1)
            expect(path.travel.y?.max).toBeCloseTo(high, 1)
        }
    })

    test("a negative R is the longer arc", async () => {
        const short = await parseGcode("G0 X0 Y0\nG2 X10 Y0 R6")
        const long = await parseGcode("G0 X0 Y0\nG2 X10 Y0 R-6")
        expect(short.travel.y?.max).toBeLessThan(3)
        expect(long.travel.y?.max).toBeGreaterThan(9)
    })

    test("the same start and end are a full circle, also as a helix", async () => {
        for (const g of ["G2", "G3"]) {
            const path = await parseGcode(`G0 X10 Y0 Z0\n${g} X10 Y0 Z-2 I-10`)
            expect(path.travel.x?.min).toBeCloseTo(-10, 1)
            expect(path.travel.y).toMatchObject({ min: expect.closeTo(-10, 1), max: expect.closeTo(10, 1) })
            expect(path.z[path.count - 1]).toBe(-2)
        }
    })

    test("G92 renames the place, the drawing goes on from there", async () => {
        expect(pointsOf(await parseGcode("G0 X10 Y10\nG92 X0 Y0\nG1 X5"))).toEqual([
            [10, 10, none],
            [15, 10, cut],
        ])
    })

    test("machine positions and stored places are not drawn, and Z alone does not interrupt", async () => {
        const path = await parseGcode("G0 X0 Y0\nG53 G0 Z0\nG1 X5\nG28\nG1 X9 Y9\nX10")
        expect(pointsOf(path)).toEqual([
            [0, 0, none],
            [5, 0, cut],
            [9, 9, none],
            [10, 9, cut],
        ])
        expect(path.travel.z).toBeUndefined()
        expect(path.isPartial).toBe(false)
    })

    test.each(["G38.2 Z-500", "G1 X#1", "G1 X[1+2]", "O100 while [#1 LT 3]", "G81 X5 Y5 Z-1 R1", "G10 L2 P1 X5"])(
        "%s: what cannot be known is left out, and said",
        async (line) => {
            const path = await parseGcode(`G54 G0 X0 Y0\n${line}\nG1 X1 Y1\nX2`)
            expect(path.isPartial).toBe(true)
            expect(pointsOf(path).at(-1)).toEqual([2, 1, cut])
            // no line across the part that is not known
            expect(pointsOf(path).filter(([x, y, kind]) => x == 1 && y == 1 && kind != none)).toEqual([])
        }
    )

    test("another coordinate system lies somewhere else: left out until the file comes back", async () => {
        const path = await parseGcode("G54 G0 X0 Y0\nG1 X1\nG55 X500 Y500\nX501\nG54 G0 X2 Y0\nG1 X3")
        expect(pointsOf(path)).toEqual([
            [0, 0, none],
            [1, 0, cut],
            [2, 0, none],
            [3, 0, cut],
        ])
        expect(path).toMatchObject({ system: "G54", isPartial: true, travel: { x: { min: 0, max: 3 } } })
    })

    test("a tool length is no move, and Z has another zero after it", async () => {
        const path = await parseGcode("G0 X0 Y0 Z5\nG43.1 Z-60\nG1 Z-1\nX5")
        expect(path.travel).toEqual({ x: { min: 0, max: 5 }, y: { min: 0, max: 0 }, z: { min: 5, max: 5 } })
        expect(path.isPartial).toBe(true)
        // the usual line at the start changes nothing by itself
        expect(await parseGcode("G17 G40 G49 G80\nG0 X0 Y0 Z5")).toMatchObject({
            isPartial: false,
            endsToolLength: true,
        })
    })

    test("moves in machine coordinates are kept for the limits", async () => {
        const path = await parseGcode("G0 X0 Y0\nG53 G0 X-900 Z0\nG20 G53 G1 X1")
        expect(path.machineTravel).toEqual({ x: { min: -900, max: 25.4 }, z: { min: 0, max: 0 } })
        expect(path.travel.x).toEqual({ min: 0, max: 0 })
    })

    test("a new zero where the tool is, before the file names a place: the shape is known, its place is not", async () => {
        for (const line of ["G92 X0 Y0", "G10 L20 P0 X0 Y0"]) {
            const path = await parseGcode(`${line}\nG1 X50 Y0\nY20`)
            expect(path.travel).toEqual({})
            expect(path.isPartial).toBe(true)
            expect(path.drawn.x).toEqual({ min: 50, max: 50 })
        }
    })

    test("G10 for another coordinate system changes nothing here", async () => {
        const other = await parseGcode("G54 G0 X10 Y0\nG10 L20 P2 X0\nG1 X15")
        expect(other).toMatchObject({ isPartial: false, travel: { x: { min: 10, max: 15 } } })
        const own = await parseGcode("G54 G0 X10 Y0\nG10 L20 P1 X0\nG1 X15")
        expect(own).toMatchObject({ isPartial: false, travel: { x: { min: 10, max: 25 } } })
        // without a name it may be the active one
        expect((await parseGcode("G0 X10 Y0\nG10 L20 P2 X0\nG1 X15")).isPartial).toBe(true)
    })

    test("only relative moves: nothing is known, and said", async () => {
        const path = await parseGcode("G91 G1 X900")
        expect(path.travel).toEqual({})
        expect(path.isPartial).toBe(true)
        // the usual way home does not move from an unknown place to another
        expect((await parseGcode("G91 G28 Z0\nG90 G0 X1 Y1")).isPartial).toBe(false)
    })

    test("every point knows its place in the file", async () => {
        const { offset, size } = await parseGcode("G0 X0 Y0\nG1 X1\n")
        expect([offset[0], offset[1], size]).toEqual([9, 15, 15])
    })

    test("every point knows its line, also of empty lines, comments, arcs and what follows the end", async () => {
        const path = await parseGcode("(head)\r\n\r\nG0 X10 Y0\r\nG4 P1\r\nG2 X10 Y0 I-10 J0\r\nM30\r\nX1\r\nX2")
        expect(new Set(path.line.slice(0, path.count))).toEqual(new Set([3, 5]))
        expect(path.lineCount).toBe(8)
        expect((await parseGcode("G0 X0 Y0\nG1 X1\n")).lineCount).toBe(2)
        expect((await parseGcode("")).lineCount).toBe(0)
    })

    test("more points than the first arrays hold", async () => {
        const path = await parseGcode(Array.from({ length: 50000 }, (_, i) => `G1 X${i} Y1`).join("\n"))
        expect(path.count).toBe(50000)
        expect(path.x[49999]).toBe(49999)
        expect([path.line[0], path.line[49999]]).toEqual([1, 50000])
    })
})

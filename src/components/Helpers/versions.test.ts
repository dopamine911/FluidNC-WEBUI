import { describe, expect, test } from "vite-plus/test"
import { compareVersions, versionNumber } from "./versions"

describe("versionNumber", () => {
    test.each([
        ["FluidNC v4.1.1 (main-5ab6bc50)", "4.1.1"],
        ["v4.1.1", "4.1.1"],
        ["v3.7-rc4", "3.7"],
        ["FluidNC v3.9.9", "3.9.9"],
        ["3.0.11", "3.0.11"],
        ["Unknown", ""],
    ])("%s", (text, number) => {
        expect(versionNumber(text)).toBe(number)
    })
})

describe("compareVersions", () => {
    test("the build after the version does not count (#29)", () => {
        expect(compareVersions("FluidNC v4.1.1 (main-5ab6bc50)", "v4.1.1")).toBe(0)
    })

    test("numbers are compared as numbers, a missing one is 0", () => {
        expect(compareVersions("3.0.9", "v3.0.11")).toBeLessThan(0)
        expect(compareVersions("4.0", "4.0.0")).toBe(0)
        expect(compareVersions("4.1", "4.0.9")).toBeGreaterThan(0)
    })
})

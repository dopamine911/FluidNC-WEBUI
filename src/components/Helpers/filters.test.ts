import { describe, expect, test } from "vite-plus/test"
import { parseFilesList, sortFiles } from "./filters"
import type { FileSort } from "../../types/files.types"

const answer = (status: string, files?: object[]) => JSON.stringify({ files, path: "", status })

describe("parseFilesList", () => {
    test("reads FluidNC's sizes, which come as text", () => {
        const list = parseFilesList(
            answer("Ok", [
                { name: "a.nc", size: "119872", datetime: "" },
                { name: "parts", size: "-1", datetime: "" },
            ]),
            false
        )
        expect(list.files.map(({ size }) => size)).toEqual([119872, -1])
        expect(list).toMatchObject({ status: "S126", failed: false })
    })

    test("an action that did not work is reported, also when the file name contains ok or error", () => {
        expect(parseFilesList(answer("Cannot delete book.nc No such file", []), false)).toMatchObject({
            status: "Cannot delete book.nc No such file",
            failed: true,
        })
        expect(parseFilesList(answer("Upload failed", []), false).failed).toBe(true)
        expect(parseFilesList(answer("error.nc deleted", []), false)).toMatchObject({
            status: "error.nc deleted",
            failed: false,
        })
    })

    test("no SD card: the answer has no files", () => {
        for (const sorted of [true, false])
            expect(parseFilesList(answer("No SD card"), sorted)).toMatchObject({
                files: [],
                status: "S110",
                noCard: true,
            })
    })
})

describe("sortFiles", () => {
    const files = [
        { name: "part10.nc", size: 5, datetime: "2026-01-02" },
        { name: "zeta", size: -1, datetime: "2026-01-09" },
        { name: "part2.nc", size: 900, datetime: "2026-01-03" },
        { name: "alpha", size: -1, datetime: "2026-01-08" },
    ]
    const sorted = (by: FileSort["by"], descending = false) =>
        sortFiles(files, { by, descending }).map(({ name }) => name)

    test("folders stay first in both directions, numbers in names count as numbers", () => {
        expect(sorted("name")).toEqual(["alpha", "zeta", "part2.nc", "part10.nc"])
        expect(sorted("name", true)).toEqual(["zeta", "alpha", "part10.nc", "part2.nc"])
        expect(sorted("size", true)).toEqual(["zeta", "alpha", "part2.nc", "part10.nc"])
        expect(sorted("datetime")).toEqual(["alpha", "zeta", "part10.nc", "part2.nc"])
    })

    test("without a column the controller's order stays", () => {
        expect(sorted(undefined)).toEqual(files.map(({ name }) => name))
    })
})

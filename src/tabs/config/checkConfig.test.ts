import { describe, expect, it } from "vite-plus/test"
import { checkConfig } from "./checkConfig"

const check = (...lines: string[]) => checkConfig(lines.join("\n")).map(({ line, message }) => [line, message])

describe("checkConfig", () => {
    it("accepts what FluidNC accepts", () => {
        expect(
            check(
                "# comment",
                "board: Greyhound",
                "name: \"a: 'b' # not a comment\"",
                "",
                "   ",
                "axes:",
                "  x:   # section with a comment",
                "    steps_per_mm: 80",
                "    motor0:",
                "      # comment at another depth",
                "  # and another",
                "  y:",
                "    limit_neg_pin: gpio.40:low",
                "'macro 0': G0 #100",
                "empty:"
            )
        ).toEqual([])
    })

    it("names the line of each error that stops FluidNC", () => {
        expect(check("a: 1", "\tb: 2", "b 2", "- c: 3", "d: 'x", '"e: 1', "f # g: 1", "  \t")).toEqual([
            [2, "S301"],
            [3, "S303"],
            [4, "S302"],
            [5, "S304"],
            [6, "S304"],
            [7, "S303"],
            [8, "S301"],
        ])
    })

    it("reports an empty file, and one with only comments", () => {
        expect(check("")).toEqual([[1, "S300"]])
        expect(check("# a: 1", " ")).toEqual([[1, "S300"]])
    })

    it("reports lines FluidNC skips because of their indentation as not fatal", () => {
        expect(checkConfig(["a:", "    b: 1", "      c: 2", "  d: 3", "e:", "  f: 4", "g: 5"].join("\n"))).toEqual([
            { line: 3, message: "S305", fatal: false },
            { line: 4, message: "S305", fatal: false },
        ])
    })
})

import { describe, expect, test } from "vite-plus/test"
import {
    completeCommand,
    matches,
    parseCommands,
    searchPattern,
    splitMatches,
    trimLines,
    type ConsoleLine,
} from "./console"

const pattern = (text: string): RegExp => {
    const result = searchPattern(text)
    if (!result) throw new Error(`no pattern for ${text}`)
    return result
}

describe("trimLines", () => {
    // adds the lines one by one, as they arrive
    const receive = (max: number, lines: Omit<ConsoleLine, "id">[]) =>
        lines.reduce<ConsoleLine[]>((kept, line, id) => {
            const added = { ...line, id }
            return trimLines([...kept, added], added, max)
        }, [])
    const status = { content: "<Run|MPos:0,0,0>", isverboseOnly: true, kind: "status" as const }

    test("status reports do not push out other lines", () => {
        const kept = receive(10, [{ content: "error:9" }, ...Array.from({ length: 200 }, () => status)])
        expect(kept[0]?.content).toBe("error:9")
        expect(kept.length).toBeLessThanOrEqual(13)
    })

    test("drops the oldest lines of a group and keeps the order", () => {
        const kept = receive(
            10,
            Array.from({ length: 13 }, (_, i) => ({ content: String(i) }))
        )
        expect(kept.map((line) => line.content)).toEqual(["3", "4", "5", "6", "7", "8", "9", "10", "11", "12"])
    })
})

describe("search", () => {
    test("plain text is literal and ignores case", () => {
        expect(splitMatches("G1 X1.5 x1a5", pattern("x1.5"))).toEqual(["G1 ", "X1.5", " x1a5"])
        expect(matches("nothing here", pattern("x1.5"))).toBe(false)
        expect(matches("a (b", pattern("(b"))).toBe(true)
    })

    test("text between slashes is a regular expression", () => {
        expect(splitMatches("error:9 and ALARM:2", pattern("/(error|alarm):\\d/"))).toEqual([
            "",
            "error:9",
            " and ",
            "ALARM:2",
            "",
        ])
    })

    test("a path is not taken for a regular expression", () => {
        expect(matches("$SD/Run=/part.nc", pattern("/part.nc"))).toBe(true)
    })

    test("an invalid expression is reported, and one that matches nothing finds nothing", () => {
        expect(searchPattern("/(/")).toBeNull()
        expect(searchPattern("")).toBeUndefined()
        expect(matches("bbb", pattern("/a*/"))).toBe(false)
    })
})

describe("commands", () => {
    const commands = parseCommands(
        [
            "$Home/X or $HX",
            "$Home or $H",
            "$Heap/Show or $Heap",
            "$SD/Run =file",
            "$WebUI/Set or $ESP401 =P=position T=type",
            "$SD/Rename",
            "ok",
        ].join("\r\n")
    )
    const complete = (input: string) => {
        const { value, found } = completeCommand(input, commands)
        return [value, found.map(({ name }) => name)]
    }

    test("reads names and description", () => {
        expect(commands).toHaveLength(6)
        expect(commands.find(({ names }) => names[0] == "$WebUI/Set")).toEqual({
            names: ["$WebUI/Set", "$ESP401"],
            description: "P=position T=type",
        })
    })

    test("extends the input as far as all commands agree, with the controller's capitals", () => {
        expect(complete("$sd")).toEqual(["$SD/R", ["$SD/Rename", "$SD/Run"]])
        expect(complete("$sd/ru")).toEqual(["$SD/Run", ["$SD/Run"]])
    })

    test("finds a command by its short name", () => {
        expect(complete("$esp")).toEqual(["$ESP401", ["$ESP401"]])
    })

    test("leaves unknown input alone", () => {
        expect(complete("$xyz")).toEqual(["$xyz", []])
    })
})

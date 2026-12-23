/*
 console.ts - the terminal's lines: how many are kept, filter and search, command completion (#54)
*/

interface ConsoleLine {
    // counts up; the line's identity while older lines are dropped
    id: number
    content: string
    type?: string
    // shown only in verbose mode
    isverboseOnly?: boolean
    // lines that can be hidden on their own: "ok" answers and status reports (with their "?")
    kind?: "ok" | "status"
}

const lineGroup = (line: ConsoleLine): string => line.kind ?? (line.isverboseOnly ? "verbose" : "")

// Drops the oldest lines of the group that `line` belongs to, once that group is 20% over `max`. Each group
// has its own limit: during a job several status reports arrive per second and would push out everything else.
const trimLines = (lines: ConsoleLine[], line: ConsoleLine, max: number): ConsoleLine[] => {
    const group = lineGroup(line)
    const count = lines.reduce((total, other) => (lineGroup(other) == group ? total + 1 : total), 0)
    if (count <= Math.floor(max * 1.2)) return lines
    let excess = count - max
    return lines.filter((other) => lineGroup(other) != group || excess-- <= 0)
}

// Search text as a pattern: /…/ is a regular expression, anything else is taken literally; case is ignored.
// undefined = nothing to search for, null = not a valid regular expression
const searchPattern = (text: string): RegExp | null | undefined => {
    if (text == "") return undefined
    const regex = /^\/(.+)\/$/.exec(text)
    try {
        return new RegExp(regex?.[1] ?? text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi")
    } catch {
        return null
    }
}

// Whether the pattern finds something; a match of nothing (/a*/) does not count
const matches = (text: string, pattern: RegExp): boolean => splitMatches(text, pattern).length > 1

// The text in pieces: even indexes are plain, odd ones match the pattern
const splitMatches = (text: string, pattern: RegExp): string[] => {
    const pieces: string[] = []
    let end = 0
    for (const match of text.matchAll(pattern)) {
        if (match[0] == "") continue
        pieces.push(text.slice(end, match.index), match[0])
        end = match.index + match[0].length
    }
    return [...pieces, text.slice(end)]
}

interface CommandInfo {
    // the full name first, then the short one: ["$Home/X", "$HX"]
    names: string[]
    description: string
}

// FluidNC's answer to $CMD, one command per line: "$Name", "$Name or $Short", each with " =description" or not
const parseCommands = (answer: string): CommandInfo[] =>
    answer
        .split(/\r?\n/)
        .filter((line) => line.startsWith("$"))
        .map((line) => {
            const [names = "", ...description] = line.split(" =")
            return { names: names.trim().split(" or "), description: description.join(" =").trim() }
        })
        .sort((a, b) => (a.names[0] ?? "").localeCompare(b.names[0] ?? ""))

// Commands with a name that starts with the input (FluidNC ignores case), and the input extended as far as all
// of them agree
const completeCommand = (
    input: string,
    commands: CommandInfo[]
): { value: string; found: { name: string; command: CommandInfo }[] } => {
    const typed = input.toLowerCase()
    const found = commands.flatMap((command) => {
        const name = command.names.find((other) => other.toLowerCase().startsWith(typed))
        return name ? [{ name, command }] : []
    })
    const first = found[0]?.name ?? input
    let length = first.length
    for (const { name } of found) while (!name.toLowerCase().startsWith(first.slice(0, length).toLowerCase())) length--
    return { value: first.slice(0, length), found }
}

export { completeCommand, matches, parseCommands, searchPattern, splitMatches, trimLines }
export type { CommandInfo, ConsoleLine }

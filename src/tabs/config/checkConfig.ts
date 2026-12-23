/*
 checkConfig.ts - what FluidNC would refuse or skip in a config.yaml, with line numbers (#58)

 The rules of FluidNC's own parser (Configuration/Tokenizer.cpp and ParserHandler.h), not of YAML in general.
 It does not know the settings themselves: a misspelt name or a wrong pin only shows after a restart.
*/

interface ConfigProblem {
    // counted from 1, as FluidNC does in its messages
    line: number
    // translation code
    message: string
    // FluidNC stops reading there; otherwise it only skips the line
    fatal: boolean
}

// "#" starts a comment at the start or after a space, outside quotes
const withoutComment = (line: string): string => {
    let quote = ""
    for (let i = 0; i < line.length; i++) {
        const char = line.charAt(i)
        if (quote) {
            if (char == quote) quote = ""
        } else if (char == '"' || char == "'") quote = char
        else if (char == "#" && (i == 0 || /\s/.test(line.charAt(i - 1)))) return line.slice(0, i)
    }
    return line
}

// The value after "name:", or the translation code of what is wrong
const readEntry = (entry: string): { value: string } | { error: string } => {
    const quote = entry.charAt(0)
    let rest: string
    if (quote == '"' || quote == "'") {
        const end = entry.indexOf(quote, 1)
        if (end == -1) return { error: "S304" }
        rest = entry.slice(end + 1).trimStart()
        if (!rest.startsWith(":")) return { error: "S303" }
        rest = rest.slice(1)
    } else {
        if (!/^\w/.test(entry)) return { error: "S302" }
        const colon = entry.indexOf(":")
        if (colon == -1) return { error: "S303" }
        rest = entry.slice(colon + 1)
    }
    const value = rest.trim()
    if (/^["']/.test(value) && !value.includes(value.charAt(0), 1)) return { error: "S304" }
    return { value }
}

const checkConfig = (text: string): ConfigProblem[] => {
    const problems: ConfigProblem[] = []
    // indentation of the open sections, outermost first
    let levels: number[] = []
    // whether a deeper line may follow: only after a name without a value
    let opensSection = false
    let isEmpty = true

    text.split("\n").forEach((content, index) => {
        const line = index + 1
        const indent = content.search(/[^ ]/)
        if (indent == -1) return
        if (content.charAt(indent) == "\t") {
            problems.push({ line, message: "S301", fatal: true })
            return
        }
        const entry = withoutComment(content.slice(indent)).trimEnd()
        if (entry == "") return
        isEmpty = false
        const result = readEntry(entry)
        if ("error" in result) {
            problems.push({ line, message: result.error, fatal: true })
            return
        }

        const current = levels.at(-1)
        let skipped = false
        if (current === undefined) levels = [indent]
        else if (indent > current) {
            if (opensSection) levels.push(indent)
            else skipped = true
        } else if (indent < current) {
            levels = levels.filter((level) => level <= indent)
            skipped = levels.at(-1) != indent
        }
        if (skipped) problems.push({ line, message: "S305", fatal: false })
        opensSection = !skipped && result.value == ""
    })

    if (isEmpty && problems.length == 0) problems.push({ line: 1, message: "S300", fatal: true })
    return problems
}

export { checkConfig }
export type { ConfigProblem }

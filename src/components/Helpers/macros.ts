/*
 macros.ts - what a command or macro needs from the machine, and FluidNC's own macros (#56)
*/
import { replaceVariables } from "./strings"
import type { Variable } from "./strings"

// "G0 X0; M5" as separate commands. Split before the names are replaced: the code for flood coolant (\xA0)
// counts as a space and would be trimmed away
const splitCommands = (action: string): string[] =>
    action
        .split(";")
        .map((command) => command.trim())
        .filter(Boolean)

// Commands FluidNC handles at once, also during a job: single characters such as ! (hold), ~ (resume), ? or an
// override. Any other command sent during a job waits and runs right after it, or is refused.
// commands: with the names (#FEEDHOLD#…) already replaced
const isRealtime = (commands: string[]): boolean =>
    commands.length > 0 &&
    commands.every((command) => command.length == 1 && ("!~?\x18".includes(command) || command >= "\x80"))

// The same for commands as they are written in the settings and buttons, "#FEEDHOLD#;!"
const runsAtOnce = (action: string, names: Variable[]): boolean =>
    isRealtime(splitCommands(action).map((command) => replaceVariables(names, command)))

// Hold, Soft Reset, safety door and jog cancel, as the character that is sent
const isStop = (command: string): boolean => command.length == 1 && "!\x18\x84\x85".includes(command)

// Could this command, sent after a stop, move the machine or switch something on? Such as a jog that waited behind a
// file list. True for all it does not know; false for questions, settings, and for spindle or coolant off
const startsSomething = (command: string): boolean => {
    const text = command.trim()
    if (/^M0?[59](\s*S0?)?$/i.test(text)) return false
    if (/^\$(J=|Jog=|H[A-Z]?$|Home|X$|.*\/Run)/i.test(text) || /^\[ESP(220|700)\]/i.test(text)) return true
    return !/^(\$|\[ESP|\?$)/i.test(text)
}

interface ConfigMacro {
    index: number
    gcode: string
}

// macro0-macro3 from config.yaml that are set, out of FluidNC's answer to $/macros ("  Macro0: G53 G0 Z0")
const parseConfigMacros = (answer: string): ConfigMacro[] =>
    answer.split(/\r?\n/).flatMap((line) => {
        const macro = /^\s*macro([0-3]):\s*(\S.*)$/i.exec(line)
        return macro?.[2] ? [{ index: Number(macro[1]), gcode: macro[2].trim() }] : []
    })

export { isRealtime, isStop, parseConfigMacros, runsAtOnce, splitCommands, startsSomething }
export type { ConfigMacro }

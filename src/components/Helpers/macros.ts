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

// The only commands that may still be sent after a stop. FluidNC has many that move the machine or switch something on
// ($J, $H, $RM=0, $GO=…), and short and long names for them: so this lists the harmless ones, not the others
const harmlessCommands = [
    // spindle and coolant off
    /^M0?[59](\s*S0?)?$/i,
    // questions
    /^\?$/,
    /^\$([$#AEGILST]|SC|SS|CMD|CD)?$/i,
    /^\$[\w/]+\/(List\w*|Show\w*|Info|Modes|Offsets|Status|Filename)(=.*)?$/i,
    // the WebUI's own, except those that run a file. One line only: FluidNC runs each line as a command
    /^\[ESP(?!220\]|700\])\d+\].*$/i,
]

// Could this command, sent after a stop, start something? Such as a jog that waited behind a file list. True for all
// it does not know, also for settings: not saving one is better than an unexpected move
const startsSomething = (command: string): boolean =>
    !harmlessCommands.some((harmless) => harmless.test(command.trim()))

// The command a request carries, whoever wrote its address: FluidNC takes the first of these three parameters
const commandInURL = (url: string): string | undefined => {
    const { pathname, searchParams } = new URL(url, "http://localhost")
    // FluidNC's page that resumes the job
    if (/\/cyclestart_reload\/?$/.test(pathname)) return "~"
    return searchParams.get("cmd") ?? searchParams.get("commandText") ?? searchParams.get("plain") ?? undefined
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

export { commandInURL, isRealtime, isStop, parseConfigMacros, runsAtOnce, splitCommands, startsSomething }
export type { ConfigMacro }

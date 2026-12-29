/*
 liveState.ts - what the machine does right now and what it waits for, worked out from the status reports

 - Accessories: which of spindle and coolant really run. FluidNC sends them as "A:" and only in the reports that
   also have "Ov:" (Report.cpp), so "Ov:" without "A:" means that all are off, and a report with neither says
   nothing. It is never old: each change puts "Ov:" into the next report (gc_ovr_changed). "Off" is what FluidNC
   commanded; the spindle may still be slowing down. The parser modes in [GC:] are what was last programmed: an open door stops the spindle while [GC:]
   still says M3.
 - Operator message: the text of a "(MSG, ...)" comment, such as "Install tool #2 then resume to continue" of a
   manual tool change. It arrives while the machine still reports Run, before M0 holds it, and must stay until the
   machine goes on.
*/

interface Accessories {
    // the command that turned the spindle on; undefined = the spindle is off
    spindle?: "M3" | "M4"
    flood: boolean
    mist: boolean
}

// the parts of getStatus' result (filters.ts) that are used here
interface StatusReport {
    a: Record<string, boolean>
    ov: Record<string, unknown> | null
}

interface MachineStatus {
    state?: string
    code?: string
}

// undefined: this report does not say
const getAccessories = ({ a, ov }: StatusReport): Accessories | undefined => {
    if (Object.keys(a).length == 0 && !ov) return undefined
    return { spindle: a.S ? "M3" : a.C ? "M4" : undefined, flood: Boolean(a.F), mist: Boolean(a.M) }
}

// message: the text inside [MSG:...]. FluidNC writes a "(MSG, text)" comment as "INFO: MSG, text" and
// "(MSG : text)" as "INFO: MSG,: text"; every other INFO, WARN and ERR line is its own log
const getOperatorMessage = (message: string): string | undefined =>
    /^INFO: MSG,[\s:,]*(?<text>.*\S)/.exec(message)?.groups?.text

// The message to keep after a status report. It ends when the machine goes on after a hold, and when it is idle
// without a job (a job reports Idle while it dwells)
const keepOperatorMessage = (
    message: string | undefined,
    lastState: string | undefined,
    state: string | undefined,
    hasFile: boolean
): string | undefined => {
    const hasResumed = lastState == "Hold" && state != "Hold"
    const isDone = state == "Idle" && !hasFile
    return hasResumed || isDone ? undefined : message
}

// Door:1 = still open, Door:2 = still stopping, Door:3 = already resuming: FluidNC ignores cycle start in all three
const canResume = ({ state, code }: MachineStatus): boolean =>
    state == "Hold" || state == "Tool" || (state == "Door" && !["1", "2", "3"].includes(code ?? ""))

// Does it wait for Resume or a reset?
const isHeld = ({ state }: MachineStatus): boolean => state == "Hold" || state == "Tool" || state == "Door"

// As after a soft reset: nothing moves and the spindle is off. A report that does not mention the spindle proves nothing
const isAtRest = (report: StatusReport & { status: MachineStatus }): boolean => {
    const accessories = getAccessories(report)
    return ["Idle", "Alarm"].includes(report.status.state ?? "") && accessories != undefined && !accessories.spindle
}

// Is there still an alarm? The safety door sent in a limit alarm hides it: FluidNC then reports Door, but goes on turning
// the spindle, and only a reset ends that. A refused command also hides it, until the next report (Error)
const isAlarmActive = (wasActive: boolean, state: string | undefined): boolean =>
    state == "Alarm" || (wasActive && (state == "Door" || state == "Error"))

const defaultQuickStop = "#SAFETYDOOR#"

// The safety door does not stop the spindle in an alarm, a soft reset does (#123). A command the user chose stays as it is
const quickStopCommand = (setting: string, hasAlarm: boolean): string =>
    hasAlarm && setting.trim() == defaultQuickStop ? "#SOFTRESET#" : setting

// How a spindle or coolant button of the Spindle card looks. modes: the parser modes, used only until the first report
// that says what really runs
const commandState = (
    command: string | undefined,
    accessories: Accessories | undefined,
    modes: string[]
): "on" | "rest" | undefined => {
    const isOff = command == "M5" || command == "M9"
    if (!accessories) {
        if (!command || !["M3", "M4", "M5", "M7", "M8", "M9"].includes(command) || !modes.includes(command))
            return undefined
        return isOff ? "rest" : "on"
    }
    const { spindle, flood, mist } = accessories
    const applies: Record<string, boolean> = {
        M3: spindle == "M3",
        M4: spindle == "M4",
        M5: !spindle,
        M7: mist,
        M8: flood,
        M9: !flood && !mist,
    }
    if (!command || !applies[command]) return undefined
    return isOff ? "rest" : "on"
}

// The spindle and coolant codes that apply now. The parser modes are only sent on request, so they can still say M5
// while a job has the spindle on
const liveCodes = ({ spindle, flood, mist }: Accessories): { spindle_mode: string[]; coolant_mode: string[] } => {
    const coolant = [mist ? "M7" : "", flood ? "M8" : ""].filter(Boolean)
    return { spindle_mode: [spindle ?? "M5"], coolant_mode: coolant.length > 0 ? coolant : ["M9"] }
}

// "?" and the like only ask; anything else may start something, also an [ESP...] command: 220 and 700 run a file
const isQuestion = (command: string): boolean => /^(\?|\$[GI#])$/i.test(command.trim())

interface LastKnown {
    isBusy: boolean
    accessories?: Accessories
    lastReportAt?: number
    // when the last command that is not a question was sent
    lastCommandAt?: number
}

// For a machine that no longer answers: do its last reports prove that nothing turns or moves? Not without a report, not
// before one of them told about the spindle, and not when a command went out after it
const isKnownStill = ({ isBusy, accessories, lastReportAt, lastCommandAt = 0 }: LastKnown): boolean =>
    !isBusy &&
    accessories != undefined &&
    !accessories.spindle &&
    lastReportAt != undefined &&
    lastCommandAt < lastReportAt

export {
    isAlarmActive,
    isKnownStill,
    isQuestion,
    canResume,
    commandState,
    liveCodes,
    getAccessories,
    getOperatorMessage,
    isAtRest,
    isHeld,
    keepOperatorMessage,
    quickStopCommand,
}
export type { Accessories }

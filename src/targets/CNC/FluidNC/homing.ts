/*
 homing.ts - which axes may be somewhere else than their position says (#149)

 The status report does not tell which axes are homed, and Unlock makes FluidNC take all of them for homed
 (disable_alarm_lock, ProcessSettings.cpp). So the page remembers it from the alarms until FluidNC reports each axis as
 homed. Kept for this browser tab, also when the page is loaded again.
*/
import { computed, signal } from "@preact/signals"
import { axisBlocks } from "../../../components/Toolpath/limits"

const allAxes = "xyzabcuvw"
// 1 hard limit, 3 reset during a move, 6 to 9 failed homing, 13 fault or E-stop pin, 18 probe hit during a move
const lostAlarms = [1, 3, 6, 7, 8, 9, 13, 18]
// It stops the motors at once too (mc_critical), but it also comes at rest, where nothing is lost
const spindleAlarm = 10
const unhomedAlarm = 14

// lost: letters of the axes, such as "xy"
const lostAfterAlarm = (lost: string, code: number, isMoving: boolean): string => {
    // also for a move with only some axes unhomed: those are known then
    if (code == unhomedAlarm) return lost || allAxes
    return lostAlarms.includes(code) || (isMoving && code == spindleAlarm) ? allAxes : lost
}

// message: the text inside [MSG:...]: "Homed:XY", or "INFO: Unhomed axes: Z" just before alarm 14
const lostAfterMessage = (lost: string, message: string): string => {
    const homed = /^Homed:([A-Z]+)$/.exec(message)?.[1]?.toLowerCase()
    const unhomed = /^INFO: Unhomed axes: *([A-Z]+)/.exec(message)?.[1]?.toLowerCase()
    return [...allAxes]
        .filter((axis) => (lost.includes(axis) || unhomed?.includes(axis)) && !homed?.includes(axis))
        .join("")
}

// From the answer to "$/axes": the axes that report "Homed". Without a homing section an axis cannot be homed, and with
// cycle -1 it only gets its position assigned. Undefined: this is not the answer
const parseHomingAxes = (answer: string): string | undefined => {
    const blocks = axisBlocks(answer)
    return blocks
        ?.filter(({ homing }) => homing != undefined && !/cycle:\s*-1\b/.test(homing))
        .map(({ axis }) => axis)
        .join("")
}

// FluidNC names only the alarms that Unlock ends; in one that needs a reset it sends just the list of all alarms
const unnamedAlarm = -1
// From the answer to "$A", for a page that has not seen the alarm. Undefined: this is not the answer, or the alarm is
// about the configuration
const parseActiveAlarm = (answer: string): number | undefined => {
    const code = /^Active alarm: (\d+)/m.exec(answer)?.[1]
    if (code != undefined) return Number(code)
    return /^1: /m.test(answer) && !/^Configuration alarm/m.test(answer) ? unnamedAlarm : undefined
}

const storageKey = "lostAxes"
const readStored = (): string => {
    try {
        return sessionStorage.getItem(storageKey) ?? ""
    } catch {
        return ""
    }
}

const lostAxes = signal(readStored())
// undefined: not known, and then every axis counts: a missing warning is worse than one too many
const homingAxes = signal<string | undefined>(undefined)
// letters of the axes to warn of
const notHomed = computed(() => [...lostAxes.value].filter((axis) => homingAxes.value?.includes(axis) ?? true))

// FluidNC was in an alarm already when the page connected, also after a loss: it may have restarted in the meantime. The
// page has to ask which one. In an alarm that came while it was connected it knows more than FluidNC tells
const isAlarmUnseen = signal(false)
let isFirstState = true
const noteConnection = (): void => {
    isFirstState = true
}
// state: from a status report
const noteState = (state: string): void => {
    if (state != "Alarm") isAlarmUnseen.value = false
    else if (isFirstState) isAlarmUnseen.value = true
    isFirstState = false
}

const setLost = (lost: string): void => {
    lostAxes.value = lost
    try {
        sessionStorage.setItem(storageKey, lost)
    } catch {
        // storage blocked by the browser: known until the page is loaded again
    }
}
// Starts from what is warned of: axes that the machine does not have never report that they are homed
const known = (): string => notHomed.peek().join("")
const noteAlarm = (code: number, isMoving: boolean): void => {
    isAlarmUnseen.value = false
    isFirstState = false
    setLost(lostAfterAlarm(known(), code, isMoving))
}
const noteMessage = (message: string): void => {
    const lost = lostAfterMessage(known(), message)
    if (lost != known()) setLost(lost)
}
// The answer to "$A". What was homed before the page connected does not count: after a restart it is none
const noteActiveAlarm = (answer: string): void => {
    if (!isAlarmUnseen.peek()) return
    isAlarmUnseen.value = false
    const lost = lostAfterAlarm("", parseActiveAlarm(answer) ?? 0, false)
    if (lost) setLost(lost)
}

export {
    homingAxes,
    isAlarmUnseen,
    lostAfterAlarm,
    lostAfterMessage,
    lostAlarms,
    noteActiveAlarm,
    noteAlarm,
    noteConnection,
    noteMessage,
    noteState,
    notHomed,
    parseActiveAlarm,
    parseHomingAxes,
    unnamedAlarm,
}

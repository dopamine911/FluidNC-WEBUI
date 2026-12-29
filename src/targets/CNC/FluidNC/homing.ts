/*
 homing.ts - which axes may be somewhere else than their position says (#149)

 The status report does not tell which axes are homed, and Unlock makes FluidNC take all of them for homed
 (disable_alarm_lock, ProcessSettings.cpp). So the page remembers it from the alarms until FluidNC reports each axis as
 homed. Kept for this browser tab, also when the page is loaded again.
*/
import { computed, signal } from "@preact/signals"
import { axisBlocks } from "../../../components/Toolpath/limits"

const allAxes = "xyzabcuvw"
// 1 hard limit, 3 reset during a move, 6 to 9 failed homing, 13 fault or E-stop pin
const lostAlarms = [1, 3, 6, 7, 8, 9, 13]
// They stop the motors at once too (mc_critical), but only a move that is running is hurt by it: 10 spindle, 18 probe hit
const lostWhileMovingAlarms = [10, 18]
const unhomedAlarm = 14

// lost: letters of the axes, such as "xy"
const lostAfterAlarm = (lost: string, code: number, isMoving: boolean): string => {
    // also for a move with only some axes unhomed: those are known then
    if (code == unhomedAlarm) return lost || allAxes
    return lostAlarms.includes(code) || (isMoving && lostWhileMovingAlarms.includes(code)) ? allAxes : lost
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

// From the answer to "$A", for a page that has not seen the alarm. FluidNC does not name every alarm
const parseActiveAlarm = (answer: string): number | undefined => {
    const code = /^Active alarm: (\d+)/m.exec(answer)?.[1]
    return code == undefined ? undefined : Number(code)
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
const noteAlarm = (code: number, isMoving: boolean): void => setLost(lostAfterAlarm(known(), code, isMoving))
const noteMessage = (message: string): void => {
    const lost = lostAfterMessage(known(), message)
    if (lost != known()) setLost(lost)
}
// The answer to "$A". What was homed before the page was opened is not known: after a restart it is none
const noteActiveAlarm = (answer: string): void => {
    const lost = lostAfterAlarm("", parseActiveAlarm(answer) ?? 0, false)
    if (lost) setLost(lost)
}

export {
    homingAxes,
    lostAfterAlarm,
    lostAfterMessage,
    noteActiveAlarm,
    noteAlarm,
    noteMessage,
    notHomed,
    parseActiveAlarm,
    parseHomingAxes,
}

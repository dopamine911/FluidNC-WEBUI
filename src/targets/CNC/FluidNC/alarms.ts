/*
 alarms.ts - what to do in each alarm (#150)

 FluidNC has two kinds behind the one state "Alarm" (measured with 5ab6bc50): after some alarms only a reset helps and
 Unlock does nothing, after all others it is the other way round. Homing starts in every alarm.
*/

import { lostAlarms, unnamedAlarm } from "./homing"

type AlarmAction = "home" | "unlock" | "reset"

// hard limit, soft limit, fault or E-stop pin, I/O expander: state "Critical" (protocol_do_alarm, Protocol.cpp)
const resetAlarms = [1, 2, 13, 16]
// a switch is pressed, and homing would refuse again
const ambiguousSwitch = 12
const expanderReset = 16
// alarms with a text "AlarmCheck:<code>": what to look at first
const checkedAlarms = [1, 2, 4, 5, 7, 8, 9, 10, 11, 12, 13, 16, 17, 18]

interface AlarmFacts {
    // 0: not known yet
    code: number
    canHome: boolean
    // the page warns of axes that are not homed. Not on a machine without homing, there the alarm tells
    isNotHomed: boolean
    isSpindleOn: boolean
}

interface AlarmStep {
    // the button to light up
    action: AlarmAction
    // keys of the sentences that say what to do
    texts: string[]
}

const alarmStep = ({ code, canHome, isNotHomed, isSpindleOn }: AlarmFacts): AlarmStep => {
    const isPositionLost = isNotHomed || lostAlarms.includes(code)
    const checks = checkedAlarms.includes(code) ? [`AlarmCheck:${code}`] : code == unnamedAlarm ? ["S488"] : []
    // Unlock and homing would leave it on; a reset stops it in every alarm. The rest stays: the text must not get longer
    // by the reset, or on a phone Home would move to where Soft Reset was
    if (isSpindleOn) return { action: "reset", texts: [...checks, "S481"] }
    if (code == expanderReset || code == unnamedAlarm) return { action: "reset", texts: checks }
    if (code == ambiguousSwitch) return { action: "unlock", texts: checks }
    if (resetAlarms.includes(code)) {
        const next = !isPositionLost ? "S482" : canHome ? "S483" : "S484"
        return { action: "reset", texts: [...checks, next] }
    }
    if (code == 0) return { action: "unlock", texts: [] }
    if (!isPositionLost) return { action: "unlock", texts: [...checks, "S485"] }
    return canHome ? { action: "home", texts: [...checks, "S486"] } : { action: "unlock", texts: [...checks, "S487"] }
}

export { alarmStep }
export type { AlarmAction, AlarmStep }

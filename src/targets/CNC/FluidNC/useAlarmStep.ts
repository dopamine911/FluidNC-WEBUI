/*
 useAlarmStep.ts - what to do in the alarm that is on. One place decides, so that the top bar, the banner and the Status
 card light up the same button (#150)
*/
import { alarmStep } from "./alarms"
import { homingAxes, notHomed } from "./homing"
import { useTargetContext } from "."

const useAlarmStep = () => {
    const { alarmCode, accessories } = useTargetContext()
    const canHome = homingAxes.value != ""
    const step = alarmStep({
        code: alarmCode,
        canHome,
        isNotHomed: notHomed.value.length > 0,
        isSpindleOn: accessories?.spindle != undefined,
    })
    return { ...step, canHome }
}

export { useAlarmStep }

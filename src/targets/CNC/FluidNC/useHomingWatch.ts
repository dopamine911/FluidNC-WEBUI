/*
 useHomingWatch.ts - asks FluidNC which axes can be homed (#149), and which alarm it is in (#150)
*/
import { useEffect } from "preact/hooks"
import { isBusyState, uiURL } from "../../../components/Helpers"
import { useHttpFn } from "../../../hooks/useHttpQueue"
import { homingAxes, isAlarmUnseen, notHomed, parseHomingAxes } from "./homing"
import { useTargetContext, useTargetContextFn } from "."

const ask = (command: string, id: string, onSuccess: (answer: string) => void): void =>
    useHttpFn.createNewRequest(uiURL("command", { plain: command }), { method: "GET", id, max: 1 }, { onSuccess })

const useHomingWatch = (): void => {
    const { status, job, alarmCode } = useTargetContext()
    // FluidNC does not answer while the machine moves
    const canAsk = status.state != "?" && !job && !isBusyState(status.state)
    const isWanted = homingAxes.value == undefined
    const hasWarning = notHomed.value.length > 0

    // again with each new warning, if there was no answer
    useEffect(() => {
        if (canAsk && isWanted)
            ask("$/axes", "homingAxes", (answer) => (homingAxes.value = parseHomingAxes(answer) ?? homingAxes.value))
    }, [canAsk, isWanted, hasWarning])

    // such as the alarm at each start of a machine that must be homed. A refused command also hides its code
    const isAlarmUnknown = isAlarmUnseen.value || (status.state == "Alarm" && alarmCode == 0)
    useEffect(() => {
        if (isAlarmUnknown) ask("$A", "activeAlarm", (answer) => useTargetContextFn.noteActiveAlarm(answer))
    }, [isAlarmUnknown])
}

export { useHomingWatch }

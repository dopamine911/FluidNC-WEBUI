/*
 useHomingWatch.ts - asks FluidNC what the page needs to warn of axes that are not homed (#149)
*/
import { useEffect } from "preact/hooks"
import { isBusyState, uiURL } from "../../../components/Helpers"
import { useHttpFn } from "../../../hooks/useHttpQueue"
import { homingAxes, noteActiveAlarm, notHomed, parseHomingAxes } from "./homing"
import { useTargetContext } from "."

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

    // the alarm came before the page was opened, such as the one at each start of a machine that must be homed
    const isAlarmUnknown = status.state == "Alarm" && alarmCode == 0
    useEffect(() => {
        if (isAlarmUnknown) ask("$A", "activeAlarm", noteActiveAlarm)
    }, [isAlarmUnknown])
}

export { useHomingWatch }

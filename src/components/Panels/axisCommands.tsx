/*
 axisCommands.tsx - home, zero and "move to" for one axis or all (#51), and when they are allowed (#53)

 Shared by the Status card's position rows (Dro.tsx) and the Jog panel, so both send the same commands:
 the "homecmd" ($H#) and "zerocmd" (G10 L20 P0 #) preferences with # replaced by the axis.
*/
import type { TargetedMouseEvent } from "preact"
import { Fragment } from "preact"
import { JogIcon } from "../Icons"
import { useTargetCommands } from "../../hooks"
import { useUiContextFn, useModalsContext } from "../../contexts"
import { useTargetContext } from "../../targets"
import { isBusyState } from "../Helpers"
import { showModal } from "../Modal"
import { T } from "../Translations"

const axisLetters = "xyzabcuvw".split("")

// The axes the machine reports and the Jog settings show
const shownAxes = (positions: Record<string, any>): string[] =>
    axisLetters.filter(
        (letter) =>
            (positions[letter] != undefined || positions[`w${letter}`] != undefined) &&
            useUiContextFn.getValue(`show${letter}`)
    )

const rotaryAxesOf = (positions: Record<string, any>): string[] =>
    shownAxes(positions).filter((letter) => !"xyz".includes(letter))

const press = (e: TargetedMouseEvent<HTMLElement>, action: () => void) => {
    useUiContextFn.haptic()
    e.currentTarget.blur()
    action()
}

// Jog feed rates changed in the Jog panel, until the page reloads. Keys: XY, Z, A, B, C, U, V, W
const currentFeedRate: Record<string, string> = {}
const setFeedRate = (key: string, value: string) => {
    currentFeedRate[key] = value
}

// The feed rate for a key: the one set in the Jog panel, else the preference (xyfeedrate, zfeedrate…)
const feedRate = (key: string) => currentFeedRate[key] ?? useUiContextFn.getValue(`${key.toLowerCase()}feedrate`)

// What has to wait, by machine state and job; also used by the file manager (hooks/useFilesManager.tsx)
const useMachineLocks = () => {
    const { status, job } = useTargetContext()
    // Homing waits until the machine is still. A job reports Idle while it dwells, hence the check for one
    const busy = Boolean(job) || isBusyState(status.state)
    // Zero and "move to": FluidNC also rejects G10 and $J in Alarm (error:9, error:8). Home stays: homing is
    // a way out of an alarm
    const inAlarm = status.state == "Alarm"
    const locked = busy || inAlarm
    // Jogs can be queued while jogging, but not when the jog comes from a job ($J= in a file or macro)
    const jogLocked = Boolean(job) || (locked && status.state != "Jog")
    return { inJob: Boolean(job), inAlarm, busy, locked, jogLocked }
}

const useAxisCommands = () => {
    const { modals } = useModalsContext()
    const { positions } = useTargetContext()
    const { targetCommands } = useTargetCommands()
    const { busy, locked, jogLocked } = useMachineLocks()

    // axis: a letter, or "" for all axes
    const home = (axis: string) => {
        targetCommands(useUiContextFn.getValue("homecmd").replace("#", axis))
    }

    // axis: a letter, or "" for every axis the machine reports
    const zero = (axis: string) => {
        const letters = axis ? [axis] : axisLetters.filter((letter) => positions[letter] || positions[`w${letter}`])
        const words = letters.map((letter) => `${letter.toUpperCase()}0`).join(" ")
        targetCommands(useUiContextFn.getValue("zerocmd").replace("#", words))
    }

    // Asks for a work position and jogs the axis there
    const showMoveToDialog = (axis: string, currentPosition: string) => {
        let targetValue = currentPosition
        const letter = axis.toUpperCase()
        const isValid = () => targetValue.length > 0 && !isNaN(Number(targetValue))
        showModal({
            modals,
            title: `Move to ${letter} position`,
            button2: { text: T("S28") },
            button1: {
                cb: () => {
                    if (!isValid()) return
                    const feed = feedRate(letter == "X" || letter == "Y" ? "XY" : letter)
                    targetCommands(`$J=G90 G21 ${letter}${targetValue} F${feed}`)
                },
                text: T("S43"),
                id: "applyMoveToBtn",
            },
            icon: <JogIcon />,
            id: "inputMoveTo",
            content: (
                <Fragment>
                    <div>{T("CN15")?.replace("$", letter) || `Enter target ${letter} position:`}</div>
                    <input
                        class="input w-full"
                        type="number"
                        step="0.01"
                        value={targetValue}
                        onInput={(e) => {
                            targetValue = (e.target as HTMLInputElement).value.trim()
                            const btn = document.getElementById("applyMoveToBtn") as HTMLButtonElement
                            if (btn) btn.disabled = !isValid()
                        }}
                    />
                </Fragment>
            ),
        })
    }

    return { home, zero, showMoveToDialog, busy, locked, jogLocked }
}

export { feedRate, press, rotaryAxesOf, setFeedRate, shownAxes, useAxisCommands, useMachineLocks }

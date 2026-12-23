/*
 axisCommands.tsx - home, zero and "move to" for one axis or all (#51)

 Shared by the Status card's position rows (Dro.tsx) and the Jog panel, so both send the same commands:
 the "homecmd" ($H#) and "zerocmd" (G10 L20 P0 #) preferences with # replaced by the axis.
*/
import { Fragment } from "preact"
import { Move } from "preact-feather"
import { useTargetCommands } from "../../hooks"
import { useUiContextFn, useModalsContext } from "../../contexts"
import { useTargetContext } from "../../targets"
import { showModal } from "../Modal"
import { T } from "../Translations"

// Jog feed rates changed in the Jog panel's menu, until the page reloads. Keys: XY, Z, A, B, C, U, V, W
const currentFeedRate: Record<string, any> = {}

// The feed rate for a key: the one set in the Jog panel, else the preference (xyfeedrate, zfeedrate…)
const feedRate = (key: string) => currentFeedRate[key] ?? useUiContextFn.getValue(`${key.toLowerCase()}feedrate`)

const useAxisCommands = () => {
    const { modals } = useModalsContext()
    const { positions } = useTargetContext()
    const { targetCommands } = useTargetCommands()

    // axis: a letter, or "" for all axes
    const home = (axis: string) => {
        targetCommands(useUiContextFn.getValue("homecmd").replace("#", axis))
    }

    // axis: a letter, or "" for every axis the machine reports
    const zero = (axis: string) => {
        const letters = axis
            ? [axis]
            : "xyzabcuvw".split("").filter((letter) => positions[letter] || positions[`w${letter}`])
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
            icon: <Move />,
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

    return { home, zero, showMoveToDialog }
}

export { currentFeedRate, useAxisCommands }

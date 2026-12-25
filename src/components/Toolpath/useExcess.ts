/*
 useExcess.ts - how far a path leaves the machine's travel, from where the work zero is now
*/
import { signal } from "@preact/signals"
import { useEffect } from "preact/hooks"
import { useHttpQueue } from "../../hooks/useHttpQueue"
import { useTargetContext } from "../../targets"
import { uiURL } from "../Helpers"
import { useMachineLocks } from "../Panels/axisCommands"
import { T } from "../Translations"
import { findExcess, parseAxisLimits } from "./limits"
import type { AxisLimits, Excess } from "./limits"
import type { AxisName, Toolpath } from "./parseGcode"

// The last answer, for all who show it. It is asked for again each time a path is opened: after a restart of the
// controller, with another config.yaml, this page goes on
const knownLimits = signal<AxisLimits | undefined>(undefined)

const useExcess = (toolpath: Toolpath | undefined): { excess: Excess[]; limits: AxisLimits; offsets: AxisOffsets } => {
    const { createNewRequest } = useHttpQueue()
    const { busy } = useMachineLocks()
    const { positions, states } = useTargetContext() as unknown as {
        positions: Record<string, string | undefined>
        states?: Record<string, { value: string | number } | undefined>
    }
    const limits = knownLimits.value
    // FluidNC does not answer while the machine moves
    const wanted = busy ? undefined : toolpath

    useEffect(() => {
        if (!wanted) return
        createNewRequest(
            uiURL("command", { plain: "$/axes" }),
            { method: "GET", id: "axisLimits", max: 1 },
            {
                onSuccess: (answer: string) => {
                    knownLimits.value = parseAxisLimits(answer) ?? knownLimits.value
                },
            }
        )
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [wanted])

    const offsets: AxisOffsets = {}
    for (const axis of ["x", "y", "z"] as const) {
        const offset = Number(positions[axis]) - Number(positions[`w${axis}`])
        if (!isNaN(offset)) offsets[axis] = offset
    }
    // The file starts with another coordinate system than the one that is active: its zero is not known here
    const active = states?.coordinate_system_select?.value
    const isOtherSystem = toolpath?.system != undefined && active != undefined && toolpath.system != active
    const excess = toolpath && limits && !isOtherSystem ? findExcess(toolpath, limits, offsets) : []
    return { excess, limits: limits ?? {}, offsets }
}

type AxisOffsets = Partial<Record<AxisName, number>>

// "Goes 12.4 mm past the X limit."
const excessText = (excess: Excess[]): string =>
    excess
        .map(({ axis, distance }) => T("S442").replace("$1", distance.toFixed(1)).replace("$2", axis.toUpperCase()))
        .join(" ")

export { excessText, useExcess }
export type { AxisOffsets }

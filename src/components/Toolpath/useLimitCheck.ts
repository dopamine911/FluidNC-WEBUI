/*
 useLimitCheck.ts - what the machine says about its limits and its zero, and whether a file stays inside them
*/
import { signal } from "@preact/signals"
import { useEffect } from "preact/hooks"
import { useHttpQueue } from "../../hooks/useHttpQueue"
import { useTargetContext } from "../../targets"
import { uiURL } from "../Helpers"
import { useMachineLocks } from "../Panels/axisCommands"
import { checkLimits, parseAxisLimits } from "./limits"
import type { AxisLimits, LimitCheck } from "./limits"
import type { AxisName, Toolpath } from "./parseGcode"

type AxisValues = Partial<Record<AxisName, number>>

const mmPerInch = 25.4
const axisNames: AxisName[] = ["x", "y", "z"]

// The last answers, for all who show them. They are asked for again each time a path is opened: after a restart of the
// controller, with another config.yaml, this page goes on
const knownLimits = signal<AxisLimits | undefined>(undefined)
// FluidNC reports positions in inches with "report_inches" ($13); its limits are always in mm
const mmPerUnit = signal<number | undefined>(undefined)

// Machine position minus work position, in mm
const offsetsOf = (positions: Record<string, string | undefined>, unit: number): AxisValues => {
    const offsets: AxisValues = {}
    for (const axis of axisNames) {
        const offset = (Number(positions[axis]) - Number(positions[`w${axis}`])) * unit
        if (!isNaN(offset)) offsets[axis] = offset
    }
    return offsets
}

interface MachinePositions {
    positions: Record<string, string | undefined>
    positionsBeforeJob: Record<string, string | undefined>
    job?: object | null
}

// The zero that the drawing is in. During a job the one before it: the file may name its places anew
const zeroOf = ({ positions, positionsBeforeJob, job }: MachinePositions, unit: number): AxisValues => {
    const beforeJob = offsetsOf(positionsBeforeJob, unit)
    // the page may have been opened during the job
    return job && Object.keys(beforeJob).length > 0 ? beforeJob : offsetsOf(positions, unit)
}

// Where the tool is in the drawing; NaN: not known
const toolPlace = (machine: MachinePositions): [number, number, number] => {
    const unit = mmPerUnit.value ?? 1
    const zero = zeroOf(machine, unit)
    const [x = NaN, y = NaN, z = NaN] = axisNames.map(
        (axis) => Number(machine.positions[axis]) * unit - (zero[axis] ?? NaN)
    )
    return [x, y, z]
}

interface MachineView {
    check: LimitCheck | undefined
    // of the axes, in work coordinates
    workLimits: AxisLimits
    // where the tool is in the drawing; NaN: not known
    tool: [number, number, number]
}

const useLimitCheck = (toolpath: Toolpath | undefined): MachineView => {
    const { createNewRequest } = useHttpQueue()
    const { busy } = useMachineLocks()
    const machine = useTargetContext() as unknown as MachinePositions & {
        states?: Record<string, { value: string | number } | undefined>
    }
    const { states } = machine
    // FluidNC does not answer while the machine moves
    const wanted = busy ? undefined : toolpath

    useEffect(() => {
        if (!wanted) return
        const ask = (command: string, id: string, onSuccess: (answer: string) => void): void =>
            createNewRequest(uiURL("command", { plain: command }), { method: "GET", id, max: 1 }, { onSuccess })
        ask("$/axes", "axisLimits", (answer) => {
            knownLimits.value = parseAxisLimits(answer) ?? knownLimits.value
        })
        ask("$13", "reportUnits", (answer) => {
            const isInches = /^\$13=(\d)/m.exec(answer)?.[1]
            if (isInches != undefined) mmPerUnit.value = isInches == "1" ? mmPerInch : 1
        })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [wanted])

    const start = zeroOf(machine, mmPerUnit.value ?? 1)

    const check =
        toolpath &&
        checkLimits(toolpath, {
            // without the unit a position in inches would be taken for one in mm
            limits: mmPerUnit.value == undefined ? undefined : knownLimits.value,
            offsets: start,
            system: states?.coordinate_system_select?.value as string | undefined,
            hasToolLength: states?.tool_length_offset_mode?.value == "G43.1",
        })
    const workLimits: AxisLimits = {}
    for (const axis of axisNames) {
        const limit = knownLimits.value?.[axis]
        const offset = start[axis]
        if (limit && offset != undefined) workLimits[axis] = { min: limit.min - offset, max: limit.max - offset }
    }
    return { check, workLimits, tool: toolPlace(machine) }
}

export { toolPlace, useLimitCheck }
export type { MachinePositions }

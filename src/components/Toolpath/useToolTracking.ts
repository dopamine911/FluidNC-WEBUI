/*
 useToolTracking.ts - follows the tool along the path of the running file

 For the whole page, not in the card: the user may be on another page during a job, and the card has to know which cuts
 were made in the meantime.
*/
import { signal, untracked, useSignalEffect } from "@preact/signals"
import { useTargetContext } from "../../targets"
import { isJobFile } from "../../targets/CNC/FluidNC/jobProgress"
import type { Job } from "../../targets/CNC/FluidNC/jobProgress"
import { trackJob } from "./toolPosition"
import type { Tracked } from "./toolPosition"
import { toolpathFile } from "./toolpathStore"
import { toolPlace } from "./useLimitCheck"
import type { MachinePositions } from "./useLimitCheck"

const trackedJob = signal<Tracked | undefined>(undefined)

const useToolTracking = (): void => {
    const machine = useTargetContext() as unknown as MachinePositions & { job?: Job | null }
    useSignalEffect(() => {
        // new with every report, and set after the positions of the same report
        const { job } = machine
        untracked(() => {
            const { path = "", toolpath } = toolpathFile.value ?? {}
            trackedJob.value =
                job && toolpath && isJobFile(job, path)
                    ? trackJob(trackedJob.value, toolpath, job, toolPlace(machine))
                    : undefined
        })
    })
}

export { trackedJob, useToolTracking }

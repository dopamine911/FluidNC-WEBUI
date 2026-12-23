/*
 jobProgress.ts - the running job, worked out from the status reports (#52)

 FluidNC reports "SD:<percent>,<path>" while it reads a file (percent = position in the file) and,
 briefly, "SD: <name>: Sent" after the last line. It reports no start time, elapsed or remaining time, so
 those come from the browser's clock. Two gaps in the reports are bridged by keeping the job while the
 machine is still busy: the moves left after the last line, and a macro called from the file.

 FluidNC reads ahead of the motion: a short file can be at 20% before the machine has moved much. The
 estimate measures the reading speed only after the first seconds, and adds the read-ahead back.
*/

interface Job {
    path: string
    name: string
    percent: number
    // the file is read to the end; the last moves are still running
    finishing: boolean
    // when the job started; undefined if the page was opened in the middle of it
    startedAt?: number
    // time spent moving since the job was first seen, and its value at the last report with a percentage
    activeMs: number
    readMs: number
    // where the reading speed is measured from
    baseline?: { percent: number; ms: number }
    lastSeen: number
}

// "sd" as getStatus (filters.ts) returns it: {} when the report has no SD field
interface SdReport {
    processed?: string
    name?: string
    sent?: boolean
}

// a first report up to this percent counts as seeing the job start
const startPercent = 2
// moving time before the baseline is taken, and the least time and progress after it for an estimate
const baselineMs = 5000
const minMeasuredMs = 5000
const minMeasuredPercent = 0.5
const busyStates = ["Run", "Hold", "Door", "Tool", "Home"]

// job: the last result; null = no job in the last report, undefined = no report yet (page just opened)
const updateJob = (job: Job | null | undefined, sd: SdReport, state: string, now: number): Job | null => {
    // time in Hold, Door or Tool does not count as moving
    const activeMs = job ? job.activeMs + (state == "Run" ? now - job.lastSeen : 0) : 0
    const percent = Number(sd.processed)

    if (sd.sent || !sd.name || isNaN(percent)) {
        if (!job || !busyStates.includes(state)) return null
        return { ...job, activeMs, lastSeen: now, ...(sd.sent ? { percent: 100, finishing: true } : {}) }
    }
    if (job && job.path == sd.name && percent >= job.percent) {
        const baseline = job.baseline ?? (activeMs >= baselineMs ? { percent, ms: activeMs } : undefined)
        return { ...job, percent, finishing: percent >= 100, activeMs, readMs: activeMs, baseline, lastSeen: now }
    }
    // a new job: another file, or the same one from the start again
    return {
        path: sd.name,
        name: sd.name.split("/").pop() || sd.name,
        percent,
        finishing: percent >= 100,
        startedAt: job !== undefined || percent <= startPercent ? now : undefined,
        activeMs: 0,
        readMs: 0,
        lastSeen: now,
    }
}

// Estimated moving time left, assuming the rest of the file runs at the speed measured so far
const remainingMs = ({ baseline, finishing, percent, readMs, activeMs, startedAt }: Job): number | undefined => {
    if (!baseline || finishing) return undefined
    const measuredMs = readMs - baseline.ms
    const measured = percent - baseline.percent
    if (measuredMs < minMeasuredMs || measured < minMeasuredPercent) return undefined
    const msPerPercent = measuredMs / measured
    // read but not yet moved; unknown for a job joined in the middle
    const readAhead = startedAt == undefined ? 0 : Math.max(0, baseline.percent - baseline.ms / msPerPercent)
    return Math.max(0, (100 - percent + readAhead) * msPerPercent - (activeMs - readMs))
}

// 0:07, 12:34, 1:02:03
const formatDuration = (ms: number): string => {
    const total = Math.round(ms / 1000)
    const h = Math.floor(total / 3600)
    const m = Math.floor(total / 60) % 60
    const s = String(total % 60).padStart(2, "0")
    return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`
}

export { updateJob, remainingMs, formatDuration }
export type { Job }

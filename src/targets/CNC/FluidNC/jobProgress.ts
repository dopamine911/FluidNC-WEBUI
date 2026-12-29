/*
 jobProgress.ts - the running job, worked out from the status reports (#52)

 FluidNC reports "SD:<percent>,<path>" while it reads a file (percent = position in the file) and,
 briefly, "SD: <name>: Sent" after the last line. It reports no start time, elapsed or remaining time, so
 those come from the browser's clock. What the reports do during one job:
 - after the last line the SD field disappears while the last moves run: the job stays until then. "Sent" is easily
   missed, and a short file is read at once: its last percent can be far below 100
 - when a macro or file is called, the field is empty until its first line is read
 - a macro or file called from the file reports its own name and percent: the job keeps its own
 - a reset aborts the job without a word about it: TargetContext clears the job when FluidNC greets again
 - an O-code loop (repeat, while, do) jumps back in the file: the percent stays at the highest one, and
   there is no estimate, because the position no longer says how much is left

 FluidNC reads ahead of the motion: a short file can be at 20% before the machine has moved much. The
 estimate measures the reading speed only after the first seconds, and adds the read-ahead back.
*/

interface Job {
    path: string
    name: string
    percent: number
    // the end was reported, by 100% or "Sent"; the last moves are still running
    finishing: boolean
    // FluidNC has read all of the file, whatever the last percent was
    isRead: boolean
    // when the job started; undefined if the page was opened in the middle of it
    startedAt?: number
    // time spent moving since the job was first seen, and its value at the last report with a percentage
    activeMs: number
    readMs: number
    // where the reading speed is measured from
    baseline?: { percent: number; ms: number }
    // the file jumped back: it has a loop
    loops: boolean
    lastSeen: number
}

// "sd" as getStatus (filters.ts) returns it: {} when the report has no SD field
interface SdReport {
    processed?: string
    name?: string
    sent?: boolean
    // "starting": the field is there, but empty
    status?: string
}

// a first report up to this percent counts as seeing the job start
const startPercent = 2
// moving time before the baseline is taken, and the least time and progress after it for an estimate
const baselineMs = 5000
const minMeasuredMs = 5000
const minMeasuredPercent = 0.5
const busyStates = ["Run", "Hold", "Door", "Tool", "Home"]

const baseName = (path: string): string => path.split("/").pop() || path

// job: the last result; null = no job in the last report, undefined = no report yet (page just opened)
const updateJob = (job: Job | null | undefined, sd: SdReport, state: string, now: number): Job | null => {
    // time in Hold, Door or Tool does not count as moving
    const activeMs = job ? job.activeMs + (state == "Run" ? now - job.lastSeen : 0) : 0
    const percent = Number(sd.processed)

    if (sd.sent || !sd.name || isNaN(percent)) {
        if (!job || !busyStates.includes(state)) return null
        // the end of a macro or file called from the job is not the job's end
        const ended = sd.sent && baseName(sd.name ?? "") == job.name
        // FluidNC leaves the field out only when no file or macro is open any more
        const isRead = ended || (!sd.sent && !sd.status)
        return { ...job, activeMs, lastSeen: now, isRead, ...(ended ? { percent: 100, finishing: true } : {}) }
    }
    if (job && job.path == sd.name) {
        const baseline = job.baseline ?? (activeMs >= baselineMs ? { percent, ms: activeMs } : undefined)
        return {
            ...job,
            percent: Math.max(percent, job.percent),
            finishing: percent >= 100,
            isRead: percent >= 100,
            loops: job.loops || percent < job.percent,
            activeMs,
            readMs: activeMs,
            baseline,
            lastSeen: now,
        }
    }
    // Another name while the job is not done: a macro or file called from it. Its time is left out of the
    // reading speed. A job joined in the middle may itself be the called one, so there the name follows.
    if (job && !job.finishing && job.startedAt != undefined) return { ...job, lastSeen: now }
    // After a job whose start was seen, or after none, this is a start. After one joined in the middle it may
    // be a file it called, or the file that called it: no start is seen until that job has ended (null).
    const seenStart = job ? job.startedAt != undefined : job === null || percent <= startPercent
    return {
        path: sd.name,
        name: baseName(sd.name),
        percent,
        finishing: percent >= 100,
        isRead: percent >= 100,
        startedAt: seenStart ? now : undefined,
        activeMs: 0,
        readMs: 0,
        loops: false,
        lastSeen: now,
    }
}

// Estimated moving time left, assuming the rest of the file runs at the speed measured so far
const remainingMs = (job: Job): number | undefined => {
    const { baseline, finishing, loops, percent, readMs, activeMs, startedAt } = job
    if (!baseline || finishing || loops) return undefined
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

// path: a file's path on its drive as the file list has it ("/parts/plate.nc"); FluidNC reports the job's path with
// the drive in front ("/sd/parts/plate.nc"), and its Linux simulator as "native_sd/parts/plate.nc"
const isJobFile = (job: Job | null | undefined, path: string): boolean =>
    job != undefined &&
    `/${job.path.replace(/^(\/|native_)(sd|littlefs|localfs|spiffs)(?=\/)/i, "").replace(/^\//, "")}` == path

export { isJobFile, updateJob, remainingMs, formatDuration }
export type { Job }

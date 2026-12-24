/*
 JobProgress.tsx - progress of the running job (#52, jobProgress.ts)

 JobStrip: a thin row under the top bar on every page; also puts the percentage in the browser tab.
 JobCard: the larger view in the Status card.
*/
import { useEffect } from "preact/hooks"
import { useSettingsContext } from "../../../../contexts"
import { T } from "../../../../components/Translations"
import { useTargetContext } from "../../.."
import { formatDuration, remainingMs, type Job } from "../jobProgress"

const elapsed = (job: Job) => (job.startedAt == undefined ? undefined : formatDuration(job.lastSeen - job.startedAt))
const remaining = (job: Job) => {
    const ms = remainingMs(job)
    return ms == undefined ? undefined : `~${formatDuration(ms)}`
}

const JobStrip = () => {
    const { job } = useTargetContext()
    const { connectionSettings } = useSettingsContext()
    const percent = job ? Math.floor(job.percent) : undefined
    const title: string = connectionSettings.current.HostName || "ESP3D"

    useEffect(() => {
        if (percent == undefined) return
        document.title = `${percent}% ${title}`
        return () => {
            document.title = title
        }
    }, [percent, title])

    if (!job) return null
    const left = remaining(job)
    return (
        <div class="bg-base-200 border-b border-base-300 text-sm">
            <div class="flex items-center gap-3 px-3 py-1 tabular-nums">
                <span class="flex-1 min-w-0 truncate font-semibold" title={job.path}>
                    {job.name}
                </span>
                {job.finishing ? (
                    <span>{T("S246")}</span>
                ) : (
                    left && (
                        <span title={T("S245")}>
                            {left} <span class="mobile:hidden">{T("S244")}</span>
                        </span>
                    )
                )}
                <strong>{percent}%</strong>
            </div>
            <div
                class="h-1 bg-primary"
                role="progressbar"
                aria-label={job.name}
                aria-valuenow={percent}
                aria-valuemin={0}
                aria-valuemax={100}
                style={{ width: `${job.percent}%` }}
            />
        </div>
    )
}

const JobCard = () => {
    const { job } = useTargetContext()
    if (!job) return null
    const percent = Math.floor(job.percent)
    const times = [
        { label: T("S243"), value: elapsed(job) },
        { label: T("S245"), value: remaining(job) },
    ]
    return (
        <div class="flex items-center gap-4">
            <div
                class="radial-progress shrink-0 bg-base-200 text-primary text-lg font-bold"
                style={{ "--value": percent, "--size": "5rem", "--thickness": "0.5rem" } as any}
                role="progressbar"
                aria-label={job.name}
                aria-valuenow={percent}>
                {percent}%
            </div>
            <div class="min-w-0 grow text-sm tabular-nums">
                <div class="truncate font-semibold" title={job.path}>
                    {job.name}
                </div>
                {job.finishing ? (
                    <div>{T("S246")}</div>
                ) : (
                    <div class="grid grid-cols-2 gap-x-3 mt-1">
                        {times.map(({ label, value }) => (
                            <div key={label}>
                                <div class="opacity-80">{label}</div>
                                <div class="text-lg font-semibold">{value ?? "–"}</div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    )
}

export { JobStrip, JobCard }

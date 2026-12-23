/*
 probing.ts - checks of the Probe and Laser fields, and the wait for a probe's result (#78, #82)
*/

interface PanelField {
    type: string
    min?: number | string
    step?: number | string
    value?: { current?: string | number }
}

// Worked out from the value itself, so a panel can ask at any time, also before its fields are drawn
const isFieldValid = ({ type, min, step, value }: PanelField): boolean => {
    if (type != "number" && type != "slider") return true
    const text = String(value?.current ?? "").trim()
    const number = Number(text)
    if (text.length == 0 || Number.isNaN(number) || number < Number(min ?? -Infinity)) return false
    if (!step) return true
    // whole steps, to avoid float precision issues
    const perUnit = Math.max(Math.round(1 / Number(step)), 1)
    return Math.round(number * perUnit) % Math.round(Number(step) * perUnit) == 0
}

// FluidNC's G38.6 to G38.9 are G38.2 to G38.5, but always relative and in mm, and they leave G90/G91 as it is.
// With G91 before the probe, a failed one left the machine in G91: in Alarm the G90 after it is refused.
const probeMove = (type: string, axis: string, distance: string | number, feed: string | number): string => {
    const isToward = type == "G38.2" || type == "G38.3"
    return `G38.${Number(type.slice(-1)) + 4} ${axis}${isToward ? "-" : ""}${distance} F${feed}`
}

interface ProbeEvents {
    on: (event: string, fn: (data?: unknown) => void) => void
    off: (event: string, fn: (data?: unknown) => void) => void
}

// door: Quick Stop. After Resume the probe move goes on, but a touch must not set the zero by itself any more
const failEvents = ["error", "alarm", "reset", "door"]

// Calls onEnd once: true only for a reported touch, false for anything else, also for no answer at all.
// Returns a function that ends the wait as failed.
const waitForProbe = (events: ProbeEvents, timeoutMs: number, onEnd: (isTouched: boolean) => void): (() => void) => {
    let isDone = false
    const end = (isTouched: boolean): void => {
        if (isDone) return
        isDone = true
        clearTimeout(timer)
        events.off("probe", onReport)
        failEvents.forEach((event) => events.off(event, fail))
        onEnd(isTouched)
    }
    const onReport = (isTouched?: unknown): void => end(isTouched === true)
    const fail = (): void => end(false)
    const timer = setTimeout(fail, timeoutMs)
    events.on("probe", onReport)
    failEvents.forEach((event) => events.on(event, fail))
    return fail
}

export { isFieldValid, probeMove, waitForProbe }
export type { ProbeEvents }

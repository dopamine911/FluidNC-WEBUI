/*
 machineState.ts - one colour per machine state, by meaning (#48)

 Idle = success (ready), Run / Jog / Home = info (moving), Hold / Door = warning (waiting),
 Alarm / Error = error (fault), anything else (Sleep, Check, Tool…) = neutral.
 Used by the top bar's state badge and the Status panel's state box. The class names are written out in
 full so Tailwind finds them.
*/

type StateColour = "success" | "info" | "warning" | "error" | "neutral"

const stateColour = (state: string): StateColour => {
    if (state == "Idle") return "success"
    if (state == "Run" || state == "Jog" || state == "Home") return "info"
    if (state == "Hold" || state == "Door") return "warning"
    if (state == "Alarm" || state == "Error") return "error"
    return "neutral"
}

const badgeClass: Record<StateColour, string> = {
    success: "badge-success",
    info: "badge-info",
    warning: "badge-warning",
    error: "badge-error",
    neutral: "badge-neutral",
}

// background + readable text; ! because it is applied over a box that has its own colours
const fillClass: Record<StateColour, string> = {
    success: "bg-success! text-success-content!",
    info: "bg-info! text-info-content!",
    warning: "bg-warning! text-warning-content!",
    error: "bg-error! text-error-content!",
    neutral: "bg-neutral! text-neutral-content!",
}

// moving, or stopped in the middle of a move
const isBusyState = (state?: string): boolean => ["Run", "Jog", "Home", "Hold", "Door", "Tool"].includes(state ?? "")

const stateBadgeClass = (state: string): string => badgeClass[stateColour(state)]
const stateFillClass = (state: string): string => fillClass[stateColour(state)]

export { isBusyState, stateBadgeClass, stateFillClass }

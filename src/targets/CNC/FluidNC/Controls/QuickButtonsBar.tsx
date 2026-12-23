/*
 QuickButtonsBar.tsx - safety controls in the top bar, on every page (#47)

 Quick Stop sends the "emergencystop" preference (default #SAFETYDOOR#), optionally after a confirmation
 ("confirmquickstop", off by default). Hold / Resume, Soft reset and Unlock ($X) send the same commands as
 the Status panel's buttons.

 "do-not-disable": disableUI (Helpers/components.tsx) skips this bar, so the machine can be stopped while
 the rest of the UI waits for a reply.
*/
import type { TargetedMouseEvent } from "preact"
import { AlertCircle, Pause, Play, RefreshCcw, Unlock } from "preact-feather"
import { useTargetCommands } from "../../../../hooks"
import { useUiContextFn, useModalsContext } from "../../../../contexts"
import { T } from "../../../../components/Translations"
import { showConfirmationModal } from "../../../../components/Modal"
import { useTargetContext } from "../../.."

// square icons below 601 px (sm), wider icons from 601 px, icon + label where the top bar itself has 940 px:
// the docked sidebar takes a part of the window
const barButtonClass = "btn btn-sm sm:btn-md btn-square sm:w-auto sm:px-3 gap-2"
const labelClass = "hidden @min-[940px]:inline"

const QuickButtonsBar = () => {
    const { targetCommands } = useTargetCommands()
    const { modals } = useModalsContext()
    const { status, job } = useTargetContext() as unknown as { status: { state?: string }; job?: object | null }
    const state = status?.state ?? ""
    // Hold and Resume are separate buttons that never move: a second tap on Hold lands on a disabled Hold,
    // never on Resume (one shared slot turned into Resume within one status report and restarted the move).
    // Off where it does nothing (FluidNC ignores it while homing; Quick Stop does stop homing), and on an idle
    // machine without a job, where it would only lock the panel until Resume. A job reports Idle while it
    // dwells (G4) and can be held there too
    const canHold =
        !["Hold", "Door", "Tool", "Home", "Check", "Alarm", "Sleep"].includes(state) &&
        (state != "Idle" || Boolean(job))
    const isMoving = Boolean(job) || state == "Run" || state == "Jog"
    // Door: Quick Stop's default (#SAFETYDOOR#) leaves the machine here; cycle start resumes once the door
    // input is closed (FluidNC ignores it while the door is open)
    const canResume = state == "Hold" || state == "Tool" || state == "Door"
    const inAlarm = state == "Alarm"

    const send = (e: TargetedMouseEvent<HTMLButtonElement>, cmd: string) => {
        useUiContextFn.haptic()
        e.currentTarget.blur()
        targetCommands(cmd)
    }

    const quickStop = (e: TargetedMouseEvent<HTMLButtonElement>) => {
        useUiContextFn.haptic()
        e.currentTarget.blur()
        const stop = () => targetCommands(useUiContextFn.getValue("emergencystop"), ";")
        if (useUiContextFn.getValue("confirmquickstop")) {
            showConfirmationModal({
                modals,
                title: T("P15"),
                content: T("S236"),
                button1: { cb: stop, text: T("S27") },
                button2: { text: T("S28") },
            })
        } else stop()
    }

    return (
        <div class="do-not-disable flex items-center gap-0.5 xs:gap-1">
            <button
                type="button"
                id="btnEStop"
                class={`${barButtonClass} btn-error`}
                title={T("P15")}
                aria-label={T("P15")}
                onClick={quickStop}>
                <AlertCircle />
                <span class={labelClass}>{T("P15")}</span>
            </button>
            <button
                type="button"
                class={`${barButtonClass} ${canHold && isMoving ? "btn-warning" : ""}`}
                title={T("Hold")}
                aria-label={T("Hold")}
                disabled={!canHold}
                onClick={(e) => send(e, "#FEEDHOLD#")}>
                <Pause />
                <span class={labelClass}>{T("Hold")}</span>
            </button>
            <button
                type="button"
                class={`${barButtonClass} ${canResume ? "btn-success" : ""}`}
                title={T("CN61")}
                aria-label={T("CN61")}
                disabled={!canResume}
                onClick={(e) => send(e, "#CYCLESTART#")}>
                <Play />
                <span class={labelClass}>{T("CN61")}</span>
            </button>
            <button
                type="button"
                class={barButtonClass}
                title={T("CN41")}
                aria-label={T("CN41")}
                onClick={(e) => send(e, "#SOFTRESET#")}>
                <RefreshCcw />
                <span class={labelClass}>{T("CN41")}</span>
            </button>
            {/* below 481 px only in the alarm banner, so the bar fits a 320 px screen */}
            <button
                type="button"
                class={`${barButtonClass} ${inAlarm ? "btn-warning" : ""} hidden xs:inline-flex`}
                title={T("CN42")}
                aria-label={T("CN42")}
                disabled={!inAlarm}
                onClick={(e) => send(e, "$X")}>
                <Unlock />
                <span class={labelClass}>{T("CN42")}</span>
            </button>
        </div>
    )
}

// Shown under the top bar while the machine is in Alarm: the alarm's text, Unlock and Soft reset. Some
// alarms only clear with a reset (FluidNC answers $X after a soft-limit alarm with "Reset to continue").
const AlarmBanner = () => {
    const { targetCommands } = useTargetCommands()
    const { status, alarmCode } = useTargetContext() as unknown as {
        status: { state?: string }
        alarmCode: number
    }
    if (status?.state != "Alarm") return null
    return (
        // flex-wrap: below 601 px the text fills the row next to the icon and the buttons go below it
        <div
            role="alert"
            class="do-not-disable alert alert-error rounded-none py-2 px-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            <AlertCircle class="shrink-0" />
            <span class="flex-1 basis-[calc(100%-3rem)] sm:basis-auto min-w-0">
                <strong>{T("Alarm")}</strong>
                {alarmCode != 0 && (
                    <span>
                        {` ${alarmCode}: `}
                        {T(`ALARM:${alarmCode}`)}
                    </span>
                )}
            </span>
            {[
                { cmd: "$X", icon: <Unlock />, label: T("CN42") },
                { cmd: "#SOFTRESET#", icon: <RefreshCcw />, label: T("CN41") },
            ].map(({ cmd, icon, label }) => (
                <button
                    key={cmd}
                    type="button"
                    class="btn btn-sm"
                    onClick={(e: TargetedMouseEvent<HTMLButtonElement>) => {
                        useUiContextFn.haptic()
                        e.currentTarget.blur()
                        targetCommands(cmd)
                    }}>
                    {icon}
                    {label}
                </button>
            ))}
        </div>
    )
}

export { QuickButtonsBar, AlarmBanner }

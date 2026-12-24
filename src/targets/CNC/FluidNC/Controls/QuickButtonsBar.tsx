/*
 QuickButtonsBar.tsx - safety controls in the top bar, on every page (#47)

 Quick Stop sends the "emergencystop" preference (default #SAFETYDOOR#), optionally after a confirmation
 ("confirmquickstop", off by default). Hold / Resume, Soft reset and Unlock ($X) send the same commands as
 the Status panel's buttons.

 "do-not-disable": disableUI (Helpers/components.tsx) skips this bar, so the machine can be stopped while
 the rest of the UI waits for a reply.
*/
import type { TargetedMouseEvent } from "preact"
import {
    AlertIcon,
    HoldIcon,
    MessageIcon,
    QuickStopIcon,
    ResumeIcon,
    SoftResetIcon,
    UnlockIcon,
} from "../../../../components/Icons"
import { useTargetCommands } from "../../../../hooks"
import { useUiContextFn, useModalsContext } from "../../../../contexts"
import { T } from "../../../../components/Translations"
import { showConfirmationModal } from "../../../../components/Modal"
import { buttonStateClass } from "../../../../components/Helpers"
import { useTargetContext } from "../../.."
import { canResume, type Accessories } from "../liveState"

// square icons of 44 px on phones (below sm, 601 px), wider icons from there, icon + label where the top bar itself has
// 940 px: the docked sidebar takes a part of the window. Below 380 px all but Quick Stop are smaller, to fit 320 px
const barButtonSize = "max-sm:size-11 sm:w-auto sm:px-3 gap-2"
const barButtonClass = `btn btn-square ${barButtonSize} max-[379px]:size-9`
// in the corner on phones: found without looking, and not between buttons that look the same
const quickStopClass = `btn btn-square btn-error ${barButtonSize} max-sm:order-last`
const labelClass = "hidden @min-[940px]:inline"

const QuickButtonsBar = () => {
    const { targetCommands } = useTargetCommands()
    const { modals } = useModalsContext()
    const { status, job } = useTargetContext() as unknown as {
        status: { state?: string; code?: string }
        job?: object | null
    }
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
    // Quick Stop's default (#SAFETYDOOR#) leaves the machine in Door; it can go on once the door input is closed
    const isResumable = canResume(status ?? {})
    const holdLook = canHold && isMoving ? "btn-warning" : state == "Hold" ? buttonStateClass.held : ""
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
                class={quickStopClass}
                title={T("P15")}
                aria-label={T("P15")}
                onClick={quickStop}>
                <QuickStopIcon />
                <span class={labelClass}>{T("P15")}</span>
            </button>
            <button
                type="button"
                class={`${barButtonClass} ${holdLook}`}
                title={T("Hold")}
                aria-label={T("Hold")}
                disabled={!canHold}
                onClick={(e) => send(e, "#FEEDHOLD#")}>
                <HoldIcon />
                <span class={labelClass}>{T("Hold")}</span>
            </button>
            <button
                type="button"
                class={`${barButtonClass} ${isResumable ? "btn-success" : ""}`}
                title={T("CN61")}
                aria-label={T("CN61")}
                disabled={!isResumable}
                onClick={(e) => send(e, "#CYCLESTART#")}>
                <ResumeIcon />
                <span class={labelClass}>{T("CN61")}</span>
            </button>
            <button
                type="button"
                class={barButtonClass}
                title={T("CN41")}
                aria-label={T("CN41")}
                onClick={(e) => send(e, "#SOFTRESET#")}>
                <SoftResetIcon />
                <span class={labelClass}>{T("CN41")}</span>
            </button>
            {/* on phones only in the alarm banner, so the bar has room for large buttons */}
            <button
                type="button"
                class={`${barButtonClass} ${inAlarm ? "btn-warning" : ""} hidden sm:inline-flex`}
                title={T("CN42")}
                aria-label={T("CN42")}
                disabled={!inAlarm}
                onClick={(e) => send(e, "$X")}>
                <UnlockIcon />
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
            <AlertIcon class="shrink-0" />
            <span class="flex-1 basis-[calc(100%-3rem)] sm:basis-60 min-w-0">
                <strong>{T("Alarm")}</strong>
                {alarmCode != 0 && (
                    <span>
                        {` ${alarmCode}: `}
                        {T(`ALARM:${alarmCode}`)}
                    </span>
                )}
            </span>
            {[
                { cmd: "$X", icon: <UnlockIcon />, label: T("CN42") },
                { cmd: "#SOFTRESET#", icon: <SoftResetIcon />, label: T("CN41") },
            ].map(({ cmd, icon, label }) => (
                <button
                    key={cmd}
                    type="button"
                    class="btn sm:btn-sm max-sm:h-11 max-sm:flex-1"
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

// Shown under the top bar while the machine waits for the operator: the program's message (a manual tool change asks
// for its tool this way), or the door. A plain Hold needs none: Resume is lit in the top bar.
const WaitBanner = () => {
    const { targetCommands } = useTargetCommands()
    const { status, operatorMessage, accessories } = useTargetContext() as unknown as {
        status: { state?: string; code?: string }
        operatorMessage?: string
        accessories?: Accessories
    }
    const isDoor = status?.state == "Door" && Boolean(status.code)
    const isMessage = status?.state == "Hold" && Boolean(operatorMessage)
    if (!isDoor && !isMessage) return null
    return (
        <div
            role="alert"
            class="do-not-disable alert alert-warning rounded-none py-2 px-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            {isDoor ? <AlertIcon class="shrink-0" /> : <MessageIcon class="shrink-0" />}
            <span class="flex-1 basis-[calc(100%-3rem)] sm:basis-60 min-w-0">
                <strong class="text-lg wrap-anywhere">
                    {isDoor ? T(status.code == "0" ? "S325" : "S239") : operatorMessage}
                </strong>
                <span class="block">
                    {isDoor ? T(`Door:${status.code}`) : accessories && T(accessories.spindle ? "S326" : "S327")}
                </span>
            </span>
            {canResume(status) && (
                <button
                    type="button"
                    class="btn btn-success w-full max-sm:h-11 sm:w-auto"
                    onClick={(e: TargetedMouseEvent<HTMLButtonElement>) => {
                        useUiContextFn.haptic()
                        e.currentTarget.blur()
                        targetCommands("#CYCLESTART#")
                    }}>
                    <ResumeIcon />
                    {T("CN61")}
                </button>
            )}
        </div>
    )
}

export { QuickButtonsBar, AlarmBanner, WaitBanner }

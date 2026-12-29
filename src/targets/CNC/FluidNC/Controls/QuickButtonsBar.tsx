/*
 QuickButtonsBar.tsx - safety controls in the top bar, on every page (#47)

 Quick Stop sends the "emergencystop" preference (default #SAFETYDOOR#; in an alarm a soft reset instead), optionally
 after a confirmation ("confirmquickstop", off by default). Hold / Resume, Soft reset and Unlock ($X) send the same commands as
 the Status panel's buttons.

 "do-not-disable": disableUI (Helpers/components.tsx) skips this bar, so the machine can be stopped while
 the rest of the UI waits for a reply.
*/
import type { FunctionalComponent, TargetedMouseEvent } from "preact"
import { Fragment } from "preact"
import {
    AlertIcon,
    HoldIcon,
    HomeIcon,
    MessageIcon,
    QuickStopIcon,
    ResumeIcon,
    SoftResetIcon,
    ToolChangeIcon,
    UnlockIcon,
} from "../../../../components/Icons"
import { useTargetCommands } from "../../../../hooks"
import { useUiContextFn, useModalsContext } from "../../../../contexts"
import { T } from "../../../../components/Translations"
import { showConfirmationModal } from "../../../../components/Modal"
import { buttonStateClass } from "../../../../components/Helpers"
import { useTargetContext, useTargetContextFn } from "../../.."
import { canResume, quickStopCommand, type Accessories } from "../liveState"
import { useAlarmStep } from "../useAlarmStep"
import { AlarmText } from "./AlarmText"

// square icons of 44 px on phones (below sm, 601 px), wider icons from there, icon + label where the top bar itself has
// 1000 px: the docked sidebar takes a part of the window. Below 380 px all but Quick Stop are smaller, to fit 320 px
const barButtonClass =
    "btn btn-square max-sm:size-11 max-[379px]:size-9 sm:w-auto sm:px-3 gap-2 [&>svg]:size-[1.125rem]"
// in the corner: found without looking, and not between buttons that look the same
const quickStopClass = "btn btn-error btn-square max-sm:size-11 sm:w-auto sm:px-4 gap-2 font-bold [&>svg]:size-5"
const labelClass = "hidden @min-[1000px]:inline"

const Divider = () => <span class="hidden sm:block w-px h-6 mx-1 bg-base-content/20" />

// children: the bar's other buttons, between these and Quick Stop
const QuickButtonsBar: FunctionalComponent = ({ children }) => {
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
    const { action } = useAlarmStep()

    const send = (e: TargetedMouseEvent<HTMLButtonElement>, cmd: string) => {
        useUiContextFn.haptic()
        e.currentTarget.blur()
        targetCommands(cmd)
    }

    const quickStop = (e: TargetedMouseEvent<HTMLButtonElement>) => {
        useUiContextFn.haptic()
        e.currentTarget.blur()
        // an alarm may come while the question is open
        const stop = () =>
            targetCommands(
                quickStopCommand(useUiContextFn.getValue("emergencystop"), useTargetContextFn.hasAlarm()),
                ";"
            )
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
        <Fragment>
            <div class="do-not-disable flex items-center gap-0.5 xs:gap-1">
                <button
                    type="button"
                    class={`${barButtonClass} ${holdLook}`}
                    id="btnHold"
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
                    id="btnResume"
                    title={T("CN61")}
                    aria-label={T("CN61")}
                    disabled={!isResumable}
                    onClick={(e) => send(e, "#CYCLESTART#")}>
                    <ResumeIcon />
                    <span class={labelClass}>{T("CN61")}</span>
                </button>
                <Divider />
                <button
                    type="button"
                    class={`${barButtonClass} ${inAlarm && action == "reset" ? "btn-warning" : ""}`}
                    title={T("CN41")}
                    aria-label={T("CN41")}
                    onClick={(e) => send(e, "#SOFTRESET#")}>
                    <SoftResetIcon />
                    <span class={labelClass}>{T("CN41")}</span>
                </button>
                {/* on phones only in the alarm banner, so the bar has room for large buttons */}
                <button
                    type="button"
                    class={`${barButtonClass} ${inAlarm && action == "unlock" ? "btn-warning" : ""} hidden sm:inline-flex`}
                    title={T("CN42")}
                    aria-label={T("CN42")}
                    disabled={!inAlarm}
                    onClick={(e) => send(e, "$X")}>
                    <UnlockIcon />
                    <span class={labelClass}>{T("CN42")}</span>
                </button>
            </div>
            <Divider />
            {children}
            <Divider />
            <div class="do-not-disable flex">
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
            </div>
        </Fragment>
    )
}

const buttonIconSize = "1rem" as any

// Shown under the top bar while the machine is in Alarm: what happened, what to do next, and the buttons for it. Only
// the light moves between the buttons, never their place: Soft Reset leads from a limit alarm to "not homed", and a second
// tap must not land on Home
const AlarmBanner = () => {
    const { targetCommands } = useTargetCommands()
    const { status, alarmCode } = useTargetContext() as unknown as {
        status: { state?: string }
        alarmCode: number
    }
    const { action, texts, canHome } = useAlarmStep()
    if (status?.state != "Alarm") return null
    const buttons = [
        ...(canHome
            ? [
                  {
                      id: "home",
                      cmd: useUiContextFn.getValue("homecmd").replace("#", ""),
                      icon: <HomeIcon size={buttonIconSize} />,
                      label: T("CN17"),
                  },
              ]
            : []),
        { id: "unlock", cmd: "$X", icon: <UnlockIcon size={buttonIconSize} />, label: T("CN42") },
        { id: "reset", cmd: "#SOFTRESET#", icon: <SoftResetIcon size={buttonIconSize} />, label: T("CN41") },
    ]
    return (
        // flex-wrap: below 601 px the text fills the row next to the icon and the buttons go below it
        <div
            role="alert"
            class="do-not-disable alert alert-error rounded-none py-2 px-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            <AlertIcon class="shrink-0" />
            <span class="flex-1 basis-[calc(100%-3rem)] sm:basis-60 min-w-0">
                <AlarmText code={alarmCode} /> <strong>{texts.map((key) => T(key)).join(" ")}</strong>
            </span>
            {buttons.map(({ id, cmd, icon, label }) => (
                <button
                    key={id}
                    type="button"
                    class={`btn sm:btn-sm max-sm:h-11 max-sm:flex-1 ${id == action ? "btn-warning" : ""}`}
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
const bannerIconSize = "1.2rem" as any
// By the code of the Door state. 0: closed, waiting for Resume. 3 is closed and resuming: only "Door"
const doorClosedCode = "0"
const doorTitles: Record<string, string> = { [doorClosedCode]: "S325", "1": "S379", "2": "S379" }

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
    // FluidNC's own text for a manual tool change: "Install tool #2 then resume to continue"
    const tool = /^Install tool #\d+(?= then )/.exec(operatorMessage ?? "")?.[0]
    return (
        <div
            role="alert"
            class="do-not-disable alert alert-warning rounded-none py-2 px-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            {isDoor && status.code == doorClosedCode ? (
                <HoldIcon class="shrink-0" />
            ) : isDoor ? (
                <AlertIcon class="shrink-0" />
            ) : tool ? (
                <ToolChangeIcon class="shrink-0" />
            ) : (
                <MessageIcon class="shrink-0" />
            )}
            <span class="flex-1 basis-[calc(100%-3rem)] sm:basis-60 min-w-0">
                <strong class="text-lg wrap-anywhere">
                    {isDoor ? T(doorTitles[status.code ?? ""] ?? "S239") : (tool ?? operatorMessage)}
                </strong>{" "}
                <span class="block sm:inline">
                    {isDoor
                        ? T(`Door:${status.code}`)
                        : [
                              tool && `${operatorMessage?.slice(tool.length).trim()}.`,
                              accessories && T(accessories.spindle ? "S326" : "S327"),
                          ]
                              .filter(Boolean)
                              .join(" ")}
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
                    <ResumeIcon size={bannerIconSize} />
                    {T("CN61")}
                </button>
            )}
        </div>
    )
}

export { QuickButtonsBar, AlarmBanner, WaitBanner }

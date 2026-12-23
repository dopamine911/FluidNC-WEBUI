/*
 Dro.tsx - the Status card's live values (#51)

 AxisRows: one row per axis with the work position (large; a click asks for a position to move to), the
 machine position (small), Home and Zero; Home all in the header row.
 LiveValues: actual feed and spindle speed (FS in the status report) with their overrides, and the rapid
 override (Ov).
 PinLights: input pins (Pn). FluidNC only reports pins that are active, so an unlit light means "not
 active" or "not configured".
*/
import type { FunctionalComponent, TargetedMouseEvent } from "preact"
import { Fragment } from "preact"
import { Home, MoreHorizontal } from "preact-feather"
import { useUiContextFn } from "../../contexts"
import { useTargetContext } from "../../targets"
import { T } from "../Translations"
import { useAxisCommands } from "./axisCommands"
import { statusCtrlsClass, extraControlClass, extraControlHeaderClass, extraControlValueClass } from "./classes"

const axisLetters = "xyzabcuvw".split("")
// moving, or stopped in the middle of a move: homing, zeroing and moving wait until it is over
const busyStates = ["Run", "Jog", "Home", "Hold", "Door", "Tool"]
// FluidNC rejects G10 and $J in Alarm (error:9, error:8). Home stays: homing is a way out of an alarm
const lockedStates = [...busyStates, "Alarm"]

// The axes the machine reports and the Jog settings show
const shownAxes = (positions: Record<string, any>): string[] =>
    axisLetters.filter(
        (letter) =>
            (positions[letter] != undefined || positions[`w${letter}`] != undefined) &&
            useUiContextFn.getValue(`show${letter}`)
    )

const press = (e: TargetedMouseEvent<HTMLButtonElement>, action: () => void) => {
    useUiContextFn.haptic()
    e.currentTarget.blur()
    action()
}

const AxisRows: FunctionalComponent = () => {
    const { positions, status } = useTargetContext()
    const { home, zero, showMoveToDialog } = useAxisCommands()
    const axes = shownAxes(positions)
    if (axes.length == 0) return null
    const busy = busyStates.includes(status.state)
    const locked = lockedStates.includes(status.state)
    const homeEach = useUiContextFn.getValue("homesingleaxis")
    return (
        <div class="my-1 grid grid-cols-[auto_1fr_auto_auto] items-center gap-x-3 gap-y-1">
            <span />
            <span class="text-right text-xs opacity-60">WPos</span>
            <span class="text-right text-xs opacity-60">MPos</span>
            <button
                type="button"
                class="btn btn-xs px-1"
                title={T("CN21")}
                aria-label={T("CN21")}
                disabled={busy}
                onClick={(e) => press(e, () => home(""))}>
                <Home size={"1rem" as any} />
                <MoreHorizontal size={"1rem" as any} />
            </button>
            {axes.map((letter) => {
                const name = letter.toUpperCase()
                const work = positions[`w${letter}`]
                return (
                    <Fragment key={letter}>
                        <strong class="text-lg text-primary">{name}</strong>
                        <button
                            type="button"
                            // disabled:text-base-content: disabled while moving, when the position matters most
                            class="btn btn-ghost btn-sm justify-end px-1 font-mono text-xl font-semibold tabular-nums disabled:text-base-content"
                            title={`${T("S237")} ${name}`}
                            disabled={locked || work == undefined}
                            onClick={(e) => press(e, () => showMoveToDialog(letter, work))}>
                            {work ?? "–"}
                        </button>
                        <span class="text-right font-mono text-xs tabular-nums opacity-60">
                            {positions[letter] ?? "–"}
                        </span>
                        <span class="flex justify-end gap-1">
                            {homeEach && (
                                <button
                                    type="button"
                                    class="btn btn-sm btn-square"
                                    title={`${T("CN10")} ${name}`}
                                    aria-label={`${T("CN10")} ${name}`}
                                    disabled={busy}
                                    onClick={(e) => press(e, () => home(name))}>
                                    <Home size={"1rem" as any} />
                                </button>
                            )}
                            <button
                                type="button"
                                class="btn btn-sm btn-square"
                                title={`${T("CN19")} ${name}`}
                                aria-label={`${T("CN19")} ${name}`}
                                disabled={locked}
                                onClick={(e) => press(e, () => zero(name))}>
                                &Oslash;
                            </button>
                        </span>
                    </Fragment>
                )
            })}
        </div>
    )
}

const LiveValues: FunctionalComponent = () => {
    const { liveSpeeds, overrides } = useTargetContext()
    const values = [
        { label: "CN9", tip: "CN68", value: liveSpeeds.feed, override: overrides.feed },
        { label: "CN64", tip: "CN67", value: liveSpeeds.spindle, override: overrides.spindle },
        { label: "CN63", tip: "CN69", value: undefined, override: overrides.rapid },
    ].filter(({ value, override }) => value != undefined || override != undefined)
    if (values.length == 0) return null
    return (
        <div class={statusCtrlsClass}>
            {values.map(({ label, tip, value, override }) => (
                <div key={label} class={extraControlClass}>
                    <div class={extraControlHeaderClass}>{T(label)}</div>
                    <div class={`${extraControlValueClass} tabular-nums`}>
                        {value != undefined && <div class="text-lg font-semibold">{value}</div>}
                        {override != undefined && <div title={T(tip)}>{override}%</div>}
                    </div>
                </div>
            ))}
        </div>
    )
}

const PinLights: FunctionalComponent = () => {
    const { positions, pinsStates } = useTargetContext()
    const pins = pinsStates as Record<string, boolean>
    const axes = shownAxes(positions).map((letter) => letter.toUpperCase())
    const lights = [
        { pin: "P", label: T("CN37"), on: "bg-info" },
        ...axes.map((axis) => ({ pin: axis, label: `${T("S238")} ${axis}`, on: "bg-error" })),
        { pin: "D", label: T("S239"), on: "bg-error" },
        { pin: "E", label: T("S240"), on: "bg-error" },
    ]
    // any other pin, once it has been active (T tool setter, H hold button, 0-3 macro buttons…)
    for (const pin of Object.keys(pins))
        if (!lights.some((light) => light.pin == pin)) lights.push({ pin, label: pin, on: "bg-warning" })
    return (
        <div role="group" aria-label={T("CN92")} class="my-2 flex flex-wrap justify-center gap-x-3 gap-y-1 text-sm">
            {lights.map(({ pin, label, on }) => (
                <span
                    key={pin}
                    data-pin={pin}
                    class={`flex items-center gap-1 ${pins[pin] ? "font-bold" : ""}`}
                    title={`${label}: ${T(pins[pin] ? "S241" : "S242")}`}>
                    <span
                        class={`size-3 rounded-full border border-base-content/30 ${pins[pin] ? on : "bg-base-300"}`}
                    />
                    {label}
                </span>
            ))}
        </div>
    )
}

export { AxisRows, LiveValues, PinLights }

/*
 Dro.tsx - the Status card's live values (#51)

 AxisRows: one row per axis with the work position (large; a click asks for a position to move to), the
 machine position (small), Home and Zero; Home all and Zero all in the header row. The keyboard shortcuts
 click these by id (btnHX, btnZX, btnHAll… in FluidNC/preferences.json).
 LiveValues: actual feed and spindle speed (FS in the status report) with their overrides, and the rapid
 override (Ov).
 PinLights: input pins (Pn). FluidNC only reports pins that are active, so an unlit light means "not
 active" or "not configured".
*/
import type { FunctionalComponent } from "preact"
import { Fragment } from "preact"
import { HomeIcon } from "../Icons"
import { useUiContextFn } from "../../contexts"
import { useTargetContext } from "../../targets"
import { notHomed } from "../../targets/CNC/FluidNC/homing"
import { useAlarmStep } from "../../targets/CNC/FluidNC/useAlarmStep"
import { T } from "../Translations"
import { buttonStateClass } from "../Helpers"
import { press, shownAxes, useAxisCommands } from "./axisCommands"
import { panelTileClass } from "./classes"

// "-99.999": on a phone a longer position needs smaller digits, or the buttons beside it leave the card
const MAX_LARGE_DIGITS = 7

const AxisRows: FunctionalComponent = () => {
    const { positions, status } = useTargetContext()
    const { home, zero, showMoveToDialog, busy, locked } = useAxisCommands()
    const { action } = useAlarmStep()
    const axes = shownAxes(positions)
    if (axes.length == 0) return null
    const isHomingNext = status.state == "Alarm" ? action == "home" : notHomed.value.length > 0
    const homeEach = useUiContextFn.getValue("homesingleaxis")
    // one size for all axes, so that their digits stay below each other
    const isLong = axes.some((letter) => String(positions[`w${letter}`] ?? "").length > MAX_LARGE_DIGITS)
    const workSize = isLong
        ? "text-lg @min-[320px]:text-xl @min-[352px]:text-2xl @min-[386px]:text-3xl"
        : "text-xl @min-[300px]:text-2xl @min-[325px]:text-3xl"
    return (
        // the digits are read from the machine: as large as the card allows
        <div class="@container">
            <div class="grid grid-cols-[auto_1fr_auto_auto] items-center gap-x-1 @min-[310px]:gap-x-3 gap-y-1">
                <span />
                <span class="text-right text-xs opacity-80">WPos</span>
                <span class="text-right text-xs opacity-80">MPos</span>
                <span class={`grid gap-1 ${homeEach ? "grid-cols-2" : "grid-cols-1"}`}>
                    <button
                        type="button"
                        id="btnHAll"
                        // the position may be lost: homing is the way out. Larger on phones: it moves the machine
                        class={`btn btn-xs gap-1 px-1 mobile:h-10 ${isHomingNext ? buttonStateClass.changed : ""}`}
                        title={T("CN21")}
                        aria-label={T("CN21")}
                        disabled={busy}
                        onClick={(e) => press(e, () => home(""))}>
                        <HomeIcon size={12} />
                        {T("S358")}
                    </button>
                    <button
                        type="button"
                        id="btnZAll"
                        class="btn btn-xs gap-1 px-1 mobile:h-10"
                        title={T("CN20")}
                        aria-label={T("CN20")}
                        disabled={locked}
                        onClick={(e) => press(e, () => zero(""))}>
                        &Oslash; {T("S358")}
                    </button>
                </span>
                {axes.map((letter) => {
                    const name = letter.toUpperCase()
                    const work = positions[`w${letter}`]
                    return (
                        <Fragment key={letter}>
                            <strong class="text-2xl text-primary">{name}</strong>
                            <button
                                type="button"
                                // disabled:text-base-content: disabled while moving, when the position matters most
                                class={`btn btn-ghost justify-end px-0 @min-[310px]:px-1 font-mono font-semibold tabular-nums disabled:text-base-content ${workSize}`}
                                title={`${T("S237")} ${name}`}
                                disabled={locked || work == undefined}
                                onClick={(e) => press(e, () => showMoveToDialog(letter, work))}>
                                {work ?? "–"}
                            </button>
                            <span class="text-right font-mono text-xs @min-[340px]:text-sm tabular-nums">
                                <span class="opacity-80">{positions[letter] ?? "–"}</span>
                                {/* below the machine position, where it takes no room from the digits or buttons */}
                                {notHomed.value.includes(letter) && (
                                    <span
                                        class="badge badge-warning badge-sm px-1.5 font-sans whitespace-nowrap"
                                        title={T("S479")}>
                                        {T("S478")}
                                    </span>
                                )}
                            </span>
                            <span class="flex justify-end gap-1">
                                {homeEach && (
                                    <button
                                        type="button"
                                        id={`btnH${name}`}
                                        class="btn btn-square"
                                        title={`${T("CN10")} ${name}`}
                                        aria-label={`${T("CN10")} ${name}`}
                                        disabled={busy}
                                        onClick={(e) => press(e, () => home(name))}>
                                        <HomeIcon size={"1rem" as any} />
                                    </button>
                                )}
                                <button
                                    type="button"
                                    id={`btnZ${name}`}
                                    class="btn btn-square"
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
        </div>
    )
}

const LiveValues: FunctionalComponent = () => {
    const { liveSpeeds, overrides } = useTargetContext()
    const values = [
        { label: "CN9", tip: "CN68", unit: "CN1", value: liveSpeeds.feed, override: overrides.feed },
        { label: "CN64", tip: "CN67", unit: "CN62", value: liveSpeeds.spindle, override: overrides.spindle },
    ].filter(({ value }) => value != undefined)
    if (values.length == 0) return null
    return (
        <div class="grid grid-cols-2 gap-2">
            {values.map(({ label, tip, unit, value, override }) => (
                <div key={label} class={panelTileClass}>
                    <div class="flex justify-between gap-2 text-xs">
                        <span class="opacity-80">{T(label)}</span>
                        {/* only what is not normal; every override is in the Overrides card */}
                        {override != undefined && Number(override) != 100 && (
                            <strong title={T(tip)}>{override}%</strong>
                        )}
                    </div>
                    <div class="text-xl font-semibold tabular-nums">
                        {value} <span class="text-xs font-normal opacity-80">{T(unit)}</span>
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
        <div role="group" aria-label={T("CN92")} class="grid grid-cols-3 gap-x-2 gap-y-1 text-sm">
            {lights.map(({ pin, label, on }) => (
                <span
                    key={pin}
                    data-pin={pin}
                    class={`flex items-center gap-1.5 min-w-0 ${pins[pin] ? "font-bold" : ""}`}
                    title={`${label}: ${T(pins[pin] ? "S241" : "S242")}`}>
                    <span
                        class={`shrink-0 size-3 rounded-full border border-base-content/30 ${pins[pin] ? on : "bg-base-300"}`}
                    />
                    {label}
                </span>
            ))}
        </div>
    )
}

export { AxisRows, LiveValues, PinLights }

/*
Jog.tsx - ESP3D WebUI component file

 Copyright (c) 2021 Luc LEBOSSE. All rights reserved.

 This code is free software; you can redistribute it and/or
 modify it under the terms of the GNU Lesser General Public
 License as published by the Free Software Foundation; either
 version 2.1 of the License, or (at your option) any later version.
 This code is distributed in the hope that it will be useful,
 but WITHOUT ANY WARRANTY; without even the implied warranty of
 MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the GNU
 Lesser General Public License for more details.
 You should have received a copy of the GNU Lesser General Public
 License along with This code; if not, write to the Free Software
 Foundation, Inc., 51 Franklin St, Fifth Floor, Boston, MA  02110-1301  USA
*/

/*
 Cross pad for X/Y with Stop in the middle, a Z column, then distance and feed rate per axis group (#53).
 Positions, home and zero are in the Status card (Dro.tsx), or here while that card is closed (#84). Home and
 zero for the rotary axis selected here are always here.

 The keyboard shortcuts click the buttons by id (keymap in FluidNC/preferences.json: btn+X, btnStop…), so
 the ids must stay, and a disabled button also disables its shortcut.
*/
import type { FunctionalComponent } from "preact"
import { Fragment } from "preact"
import { EditIcon, HomeIcon, JogDownIcon, JogIcon, JogLeftIcon, JogRightIcon, JogUpIcon, StopIcon } from "../Icons"
import { useTargetCommands } from "../../hooks"
import { useUiContext, useUiContextFn, useModalsContext } from "../../contexts"
import { T } from "../Translations"
import { PanelCard } from "./Card"
import { AxisRows } from "./Dro"
import { useEffect, useRef, useState } from "preact/hooks"
import { showModal } from "../Modal"
import { buttonStateClass } from "../Helpers"
import { useTargetContext } from "../../targets"
import { feedRate, press, rotaryAxesOf, setFeedRate, shownAxes, useAxisCommands } from "./axisCommands"

type AxisGroup = "XY" | "Z"

// 56 px high, for a finger or a glove
const padButtonClass = "btn w-full h-14 px-0 flex-col gap-0"
const iconSize = "1rem" as any
const arrows: Record<string, FunctionalComponent<any>> = {
    "X-": JogLeftIcon,
    "X+": JogRightIcon,
    "Y-": JogDownIcon,
    "Y+": JogUpIcon,
    "Z-": JogDownIcon,
    "Z+": JogUpIcon,
}

const distances: Record<AxisGroup, { setting: string; idPrefix: string; values: string[] }> = {
    XY: { setting: "jogdistancedefault", idPrefix: "move_xy_", values: ["0.1", "1", "10", "50", "100"] },
    Z: { setting: "zjogdistancedefault", idPrefix: "move_z_", values: ["0.1", "1", "10", "25", "50"] },
}

const feedRateFieldId = "newFeedRate"
// ms from the press to the first report of the move
const longestStartDelay = 3000

// Chosen in the panel, kept until the page reloads; before that the preferences apply
const chosenDistance: Partial<Record<AxisGroup, string>> = {}
let chosenRotaryAxis = ""

const jogDistance = (group: AxisGroup): string =>
    chosenDistance[group] ?? useUiContextFn.getValue(distances[group].setting)

const JogPanel: FunctionalComponent = () => {
    const { panels } = useUiContext()
    const { modals } = useModalsContext()
    const { positions, job, status } = useTargetContext()
    const { targetCommands } = useTargetCommands()
    const { home, zero, busy, locked, jogLocked } = useAxisCommands()
    // the choices live outside the component, so they survive closing the panel
    const [, setChanges] = useState(0)
    // the button whose move is under way, such as "X+"
    const [movingButton, setMovingButton] = useState("")
    const pressedAt = useRef(0)
    // Forgotten when the move ends. A jog that starts long after the last press comes from elsewhere: a pendant, the
    // terminal or another page
    useEffect(() => {
        const isOwnMove = status.state == "Jog" && Date.now() - pressedAt.current < longestStartDelay
        if (!isOwnMove) setMovingButton("")
    }, [status.state])
    const redraw = () => setChanges((changes) => changes + 1)

    const axes = shownAxes(positions).map((letter) => letter.toUpperCase())
    const rotaryAxes = rotaryAxesOf(positions).map((letter) => letter.toUpperCase())
    const rotaryAxis = rotaryAxes.includes(chosenRotaryAxis) ? chosenRotaryAxis : rotaryAxes[0]
    const groups = [
        ...(axes.includes("X") || axes.includes("Y") ? ["XY" as const] : []),
        ...(axes.includes("Z") ? ["Z" as const] : []),
    ]

    const selectRotaryAxis = (axis: string | undefined) => {
        if (!axis) return
        chosenRotaryAxis = axis
        redraw()
    }
    const stepRotaryAxis = (step: number) => {
        const count = rotaryAxes.length
        selectRotaryAxis(rotaryAxes[(rotaryAxes.indexOf(rotaryAxis ?? "") + step + count) % count])
    }

    const feedKey = (axis: string) => (axis == "X" || axis == "Y" ? "XY" : axis)

    // rotary axes use the X/Y distance
    const jog = (axis: string, direction: "+" | "-") => {
        const distance = jogDistance(axis == "Z" ? "Z" : "XY")
        targetCommands(`$J=G91 G21 ${axis}${direction}${distance} F${feedRate(feedKey(axis))}`)
    }

    const askFeedRate = (key: string) => {
        const title = key == "XY" ? T("CN2") : T("CN3").replace("$", key)
        let value = String(feedRate(key))
        const isValid = () => Number(value) >= 0.1
        showModal({
            modals,
            title,
            button2: { text: T("S28") },
            button1: {
                cb: () => {
                    if (!isValid()) return
                    setFeedRate(key, value)
                    redraw()
                },
                text: T("S43"),
                id: "applyFrBtn",
            },
            icon: <EditIcon />,
            id: "inputFeedrate",
            content: (
                <Fragment>
                    <label for={feedRateFieldId} class="block mb-1 text-sm">
                        {title}
                    </label>
                    <input
                        id={feedRateFieldId}
                        class="input w-full"
                        type="number"
                        step="0.1"
                        value={value}
                        onInput={(e) => {
                            value = e.currentTarget.value.trim()
                            const btn = document.getElementById("applyFrBtn") as HTMLButtonElement
                            if (btn) btn.disabled = !isValid()
                        }}
                    />
                </Fragment>
            ),
        })
    }

    const jogButton = (axis: string, direction: "+" | "-", id = `btn${direction}${axis}`) => {
        // an axis that is not shown leaves its place in the pad empty
        if (!axes.includes(axis)) return <span />
        const name = `${axis}${direction}`
        const Arrow = arrows[name]
        const isMoving = status.state == "Jog" && movingButton == name
        return (
            <button
                type="button"
                id={id}
                class={`${padButtonClass} text-base ${isMoving ? buttonStateClass.running : ""}`}
                title={`${T("S66")} ${name}`}
                aria-label={`${T("S66")} ${name}`}
                disabled={jogLocked}
                onClick={(e) =>
                    press(e, () => {
                        pressedAt.current = Date.now()
                        setMovingButton(name)
                        jog(axis, direction)
                    })
                }>
                {Arrow && <Arrow size={iconSize} />}
                {name}
            </button>
        )
    }

    const feedButton = (key: string) => {
        const title = key == "XY" ? T("CN2") : T("CN3").replace("$", key)
        return (
            <button
                type="button"
                class="btn btn-ghost px-2 tabular-nums"
                title={title}
                aria-label={title}
                onClick={(e) => press(e, () => askFeedRate(key))}>
                {feedRate(key)} <span class="text-xs font-normal opacity-80">{T("CN1")}</span>
            </button>
        )
    }

    return (
        <PanelCard id="jogPanel" icon={<JogIcon />} title={T("S66")}>
            <div class="flex flex-col gap-3 p-3">
                {/* never in both cards: the shortcuts find the buttons by id */}
                {!panels.visibles.some(({ id }) => id == "statusPanel") && (
                    <div class="w-full">
                        <AxisRows />
                    </div>
                )}
                {job ? (
                    // the pad could do nothing, and on a phone it would push the overrides off the screen
                    <p class="m-0 text-center text-sm">{T("S247")}</p>
                ) : (
                    <Fragment>
                        <div class="grid grid-cols-[1fr_1fr_1fr_0.75rem_1fr] gap-1.5 w-full max-w-96 mx-auto">
                            <span />
                            {jogButton("Y", "+")}
                            <span />
                            <span />
                            {jogButton("Z", "+")}
                            {jogButton("X", "-")}
                            <button
                                type="button"
                                id="btnStop"
                                // solid only while there is a jog to stop
                                class={`${padButtonClass} btn-error ${status.state == "Jog" ? "" : "btn-soft"}`}
                                title={T("btnStop")}
                                aria-label={T("btnStop")}
                                disabled={jogLocked}
                                onClick={(e) =>
                                    press(e, () => targetCommands(useUiContextFn.getValue("jogstopcmd"), ";"))
                                }>
                                <StopIcon size={iconSize} />
                                {T("CN23")}
                            </button>
                            {jogButton("X", "+")}
                            <span />
                            <span />
                            <span />
                            {jogButton("Y", "-")}
                            <span />
                            <span />
                            {jogButton("Z", "-")}
                        </div>
                        <div class="grid grid-cols-[auto_1fr_auto] items-center gap-x-2 gap-y-1.5">
                            <span />
                            <span class="text-xs opacity-80">
                                {T("CN18")}, {T("CN96")}
                            </span>
                            <span class="text-xs text-end pe-2 opacity-80">{T("CN60")}</span>
                            {groups.map((group) => {
                                const { idPrefix, values } = distances[group]
                                return (
                                    <Fragment key={group}>
                                        <strong class="text-primary">{group}</strong>
                                        <div class="join" role="radiogroup" aria-label={`${T("CN18")} ${group}`}>
                                            {values.map((value) => (
                                                <input
                                                    key={value}
                                                    type="radio"
                                                    class="join-item btn flex-1 min-w-0 px-0 tabular-nums"
                                                    id={`${idPrefix}${value.replace(".", "_")}`}
                                                    name={`select_distance_${group.toLowerCase()}`}
                                                    value={value}
                                                    aria-label={value}
                                                    checked={jogDistance(group) == value}
                                                    onClick={(e) =>
                                                        press(e, () => {
                                                            chosenDistance[group] = value
                                                            redraw()
                                                        })
                                                    }
                                                />
                                            ))}
                                        </div>
                                        {feedButton(group)}
                                    </Fragment>
                                )
                            })}
                        </div>
                    </Fragment>
                )}
                {rotaryAxis && !job && (
                    <div class="flex flex-wrap items-center justify-center gap-1 [&_.h-14]:w-14">
                        {/* targets of the "next / previous rotary axis" shortcuts */}
                        <div class="hidden" id="btnaxisSel+" onClick={() => stepRotaryAxis(1)} />
                        <div class="hidden" id="btnaxisSel-" onClick={() => stepRotaryAxis(-1)} />
                        <select
                            id="selectAxisList"
                            class="select w-auto"
                            aria-label={T("CN8")}
                            value={rotaryAxis}
                            onChange={(e) => selectRotaryAxis(e.currentTarget.value)}>
                            {rotaryAxes.map((axis) => (
                                <option key={axis} value={axis}>
                                    {axis}
                                </option>
                            ))}
                        </select>
                        {jogButton(rotaryAxis, "-", "btn-axis")}
                        {jogButton(rotaryAxis, "+", "btn+axis")}
                        {useUiContextFn.getValue("homesingleaxis") && (
                            <button
                                type="button"
                                id="btnHaxis"
                                class="btn btn-square"
                                title={`${T("CN10")} ${rotaryAxis}`}
                                aria-label={`${T("CN10")} ${rotaryAxis}`}
                                disabled={busy}
                                onClick={(e) => press(e, () => home(rotaryAxis))}>
                                <HomeIcon size={"1rem" as any} />
                            </button>
                        )}
                        <button
                            type="button"
                            id="btnZaxis"
                            class="btn btn-square"
                            title={`${T("CN19")} ${rotaryAxis}`}
                            aria-label={`${T("CN19")} ${rotaryAxis}`}
                            disabled={locked}
                            onClick={(e) => press(e, () => zero(rotaryAxis))}>
                            &Oslash;
                        </button>
                        {feedButton(rotaryAxis)}
                    </div>
                )}
            </div>
        </PanelCard>
    )
}

const JogPanelElement = {
    id: "jogPanel",
    content: <JogPanel />,
    name: "S66",
    icon: <JogIcon />,
    show: "showjogpanel",
    onstart: "openjogonstart",
    settingid: "jog",
}

export { JogPanel, JogPanelElement }

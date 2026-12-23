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
import { Move, Home, Edit3, StopCircle } from "preact-feather"
import { useTargetCommands } from "../../hooks"
import { useUiContext, useUiContextFn, useModalsContext } from "../../contexts"
import { T } from "../Translations"
import { PanelCard } from "./Card"
import { AxisRows } from "./Dro"
import { useState } from "preact/hooks"
import { showModal } from "../Modal"
import { useTargetContext } from "../../targets"
import { feedRate, press, setFeedRate, shownAxes, useAxisCommands } from "./axisCommands"

type AxisGroup = "XY" | "Z"

const distances: Record<AxisGroup, { setting: string; idPrefix: string; values: string[] }> = {
    XY: { setting: "jogdistancedefault", idPrefix: "move_xy_", values: ["0.1", "1", "10", "50", "100"] },
    Z: { setting: "zjogdistancedefault", idPrefix: "move_z_", values: ["0.1", "1", "10", "25", "50"] },
}

// Chosen in the panel, kept until the page reloads; before that the preferences apply
const chosenDistance: Partial<Record<AxisGroup, string>> = {}
let chosenRotaryAxis = ""

const jogDistance = (group: AxisGroup): string =>
    chosenDistance[group] ?? useUiContextFn.getValue(distances[group].setting)

const JogPanel: FunctionalComponent = () => {
    const { panels } = useUiContext()
    const { modals } = useModalsContext()
    const { positions, job } = useTargetContext()
    const { targetCommands } = useTargetCommands()
    const { home, zero, busy, locked, jogLocked } = useAxisCommands()
    // the choices live outside the component, so they survive closing the panel
    const [, setChanges] = useState(0)
    const redraw = () => setChanges((changes) => changes + 1)

    const axes = shownAxes(positions).map((letter) => letter.toUpperCase())
    const rotaryAxes = axes.filter((axis) => !"XYZ".includes(axis))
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
            icon: <Edit3 />,
            id: "inputFeedrate",
            content: (
                <Fragment>
                    <div>{title}</div>
                    <input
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
        return (
            <button
                type="button"
                id={id}
                class="btn btn-lg btn-square text-base"
                title={`${T("S66")} ${name}`}
                aria-label={`${T("S66")} ${name}`}
                disabled={jogLocked}
                onClick={(e) => press(e, () => jog(axis, direction))}>
                {name}
            </button>
        )
    }

    const feedButton = (key: string) => {
        const title = key == "XY" ? T("CN2") : T("CN3").replace("$", key)
        return (
            <button
                type="button"
                class="btn btn-sm px-2 tabular-nums"
                title={title}
                aria-label={title}
                onClick={(e) => press(e, () => askFeedRate(key))}>
                {feedRate(key)}
            </button>
        )
    }

    return (
        <PanelCard id="jogPanel" icon={<Move />} title={T("S66")}>
            <div class="flex flex-col items-center gap-3 p-2">
                {/* never in both cards: the shortcuts find the buttons by id */}
                {!panels.visibles.some(({ id }) => id == "statusPanel") && (
                    <div class="w-full">
                        <AxisRows />
                    </div>
                )}
                <div class="flex justify-center gap-6">
                    <div class="grid grid-cols-3 gap-1">
                        <span />
                        {jogButton("Y", "+")}
                        <span />
                        {jogButton("X", "-")}
                        {/* The firmware ignores jog cancel unless it is jogging, so this must not look like a
                            stop while a job runs */}
                        <button
                            type="button"
                            id="btnStop"
                            class="btn btn-lg btn-square btn-error"
                            title={T("btnStop")}
                            aria-label={T("btnStop")}
                            disabled={jogLocked}
                            onClick={(e) => press(e, () => targetCommands(useUiContextFn.getValue("jogstopcmd"), ";"))}>
                            <StopCircle />
                        </button>
                        {jogButton("X", "+")}
                        <span />
                        {jogButton("Y", "-")}
                        <span />
                    </div>
                    {axes.includes("Z") && (
                        <div class="flex flex-col justify-between">
                            {jogButton("Z", "+")}
                            {jogButton("Z", "-")}
                        </div>
                    )}
                </div>
                {job && <div class="text-center text-sm opacity-70">{T("S247")}</div>}
                <div class="grid grid-cols-[auto_auto_auto] items-center gap-x-2 gap-y-1">
                    <span />
                    <span class="text-center text-xs opacity-60">mm</span>
                    <span class="text-center text-xs opacity-60">{T("CN1")}</span>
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
                                            class="join-item btn btn-sm px-2"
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
                {rotaryAxis && (
                    <div class="flex flex-wrap items-center justify-center gap-1">
                        {/* targets of the "next / previous rotary axis" shortcuts */}
                        <div class="hidden" id="btnaxisSel+" onClick={() => stepRotaryAxis(1)} />
                        <div class="hidden" id="btnaxisSel-" onClick={() => stepRotaryAxis(-1)} />
                        <select
                            id="selectAxisList"
                            class="select select-sm w-auto"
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
                                class="btn btn-sm btn-square"
                                title={`${T("CN10")} ${rotaryAxis}`}
                                aria-label={`${T("CN10")} ${rotaryAxis}`}
                                disabled={busy}
                                onClick={(e) => press(e, () => home(rotaryAxis))}>
                                <Home size={"1rem" as any} />
                            </button>
                        )}
                        <button
                            type="button"
                            id="btnZaxis"
                            class="btn btn-sm btn-square"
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
    icon: "Move",
    show: "showjogpanel",
    onstart: "openjogonstart",
    settingid: "jog",
}

export { JogPanel, JogPanelElement }

/*
SpindleCNC.js - ESP3D WebUI component file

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

import type { FunctionalComponent } from "preact"
import { useState } from "preact/hooks"
import { FloodIcon, MistIcon, SpindleIcon, SpindleStopIcon } from "../Icons"
import { T } from "../Translations"
import { useUiContextFn } from "../../contexts"
import { useTargetContext, variablesList } from "../../targets"
import { commandState, type Accessories } from "../../targets/CNC/FluidNC/liveState"
import { useTargetCommands } from "../../hooks"
import { buttonStateClass, runsAtOnce } from "../Helpers"
import { PanelCard } from "./Card"
import { NumberField, type FieldValue } from "./PanelField"
import { panelRowClass } from "./classes"
import { press, useMachineLocks } from "./axisCommands"
import { isFieldValid } from "./probing"

// kept while the card is closed, until the page reloads
const spindleSpeed: FieldValue = {}

type ModeValue = { value: string }

interface CodeButton {
    code: string
    // what the code does, in a word
    caption: string
    tip: string
    // sent with S and the speed of the field above
    hasSpeed?: boolean
}

const joinedButtonClass = "join-item btn flex-1 min-w-0 px-1 gap-1.5"

const SpindlePanel: FunctionalComponent = () => {
    const { status, states, accessories } = useTargetContext() as unknown as {
        status: { state?: string }
        states?: Record<string, ModeValue | ModeValue[] | undefined>
        accessories?: Accessories
    }
    const { targetCommands } = useTargetCommands()
    const { locked, inJob, inAlarm } = useMachineLocks()
    const [, setUpdates] = useState(0)
    const redraw = () => setUpdates((count) => count + 1)
    const isOn = (setting: string): boolean => Boolean(useUiContextFn.getValue(setting))

    if (spindleSpeed.current == undefined) spindleSpeed.current = useUiContextFn.getValue("spindlespeed")
    const isSpeedValid = isFieldValid({ type: "number", value: spindleSpeed }) && Number(spindleSpeed.current) > 0

    const spindleCodes: CodeButton[] = [
        { code: "M3", caption: "S328", tip: "CN74", hasSpeed: true },
        ...(isOn("showM4ctrls") ? [{ code: "M4", caption: "S329", tip: "CN75", hasSpeed: true }] : []),
        { code: "M5", caption: "CN23", tip: "CN76" },
    ]
    const hasCoolant = isOn("showCoolantctrls")
    const coolantCodes: CodeButton[] = [
        ...(isOn("showM7ctrls") ? [{ code: "M7", caption: "S331", tip: "CN77" }] : []),
        { code: "M8", caption: "S330", tip: "CN78" },
        { code: "M9", caption: "S332", tip: "CN79" },
    ]
    // Realtime commands, which also work during a job. They stay in place and are only locked where FluidNC ignores
    // them, so no button moves under a finger when the state changes
    const coolantStates = ["Idle", "Run", "Hold"]
    const toggles = [
        {
            command: "#T-SPINDLESTOP#",
            icon: SpindleStopIcon,
            label: "CN36",
            tip: "CN81",
            states: ["Hold"],
            isShown: true,
        },
        {
            command: "#T-FLOODCOOLANT#",
            icon: FloodIcon,
            label: "S330",
            tip: "CN82",
            states: coolantStates,
            isShown: hasCoolant,
        },
        {
            command: "#T-MISTCOOLANT#",
            icon: MistIcon,
            label: "S331",
            tip: "CN83",
            states: coolantStates,
            isShown: hasCoolant && isOn("showMistctrls"),
        },
    ].filter(({ isShown }) => isShown)

    const codeButton = (mode: string, { code, caption, tip, hasSpeed }: CodeButton) => {
        const modes = [states?.[mode]].flat().map((entry) => entry?.value ?? "")
        const look = commandState(code, accessories, modes)
        return (
            <button
                key={code}
                type="button"
                class={`${joinedButtonClass} ${look ? buttonStateClass[look] : ""}`}
                title={T(tip)}
                // G-code sent now would run by itself when the job or move ends (#97). In Alarm FluidNC rejects it (error:9)
                disabled={(hasSpeed && !isSpeedValid) || (locked && !runsAtOnce(code, variablesList.commands))}
                onClick={(e) => press(e, () => targetCommands(hasSpeed ? `${code} S${spindleSpeed.current}` : code))}>
                {/* a dot as well: in the dim theme a selected button is green too */}
                {look == "on" && <span class="shrink-0 size-2 rounded-full bg-current" />}
                <span class="font-mono">{code}</span>
                <span class="truncate text-xs font-normal">{T(caption)}</span>
            </button>
        )
    }

    return (
        <PanelCard id="SpindlePanel" icon={<SpindleIcon />} title={T("CN36")}>
            <div class="flex flex-col gap-2 p-3">
                {/* not in Alarm: FluidNC ignores the Quick Stop that this text names, so the spindle would keep turning */}
                {inJob && !inAlarm && <p class="m-0 text-sm">{T("S284")}</p>}
                {/* unless "off_on_alarm" is set, the spindle keeps turning in Alarm, and M5 is rejected */}
                {inAlarm && <p class="m-0 text-sm">{T("S381")}</p>}
                <div class={panelRowClass}>
                    <span class="text-sm">{T("CN64")}</span>
                    <NumberField
                        id="spindlespeedInput"
                        label="CN59"
                        unit="CN62"
                        value={spindleSpeed}
                        min={0}
                        onChange={redraw}
                        hideLabel
                    />
                </div>
                <div class={panelRowClass}>
                    <span class="text-sm">{T("CN36")}</span>
                    <div class="join">{spindleCodes.map((button) => codeButton("spindle_mode", button))}</div>
                </div>
                {hasCoolant && (
                    <div class={panelRowClass}>
                        <span class="text-sm">{T("CN38")}</span>
                        <div class="join">{coolantCodes.map((button) => codeButton("coolant_mode", button))}</div>
                    </div>
                )}
                <div class={panelRowClass}>
                    <span class="text-sm">{T("CN39")}</span>
                    <button
                        type="button"
                        class="btn gap-1.5"
                        title={T("CN109")}
                        disabled={locked && !runsAtOnce("M6", variablesList.commands)}
                        onClick={(e) => press(e, () => targetCommands("M6"))}>
                        <span class="font-mono">M6</span>
                        <span class="text-xs font-normal">{T("CN109")}</span>
                    </button>
                </div>
                <div class={panelRowClass}>
                    <span class="text-sm">{T("CN80")}</span>
                    <div class="join">
                        {toggles.map(({ command, icon: Icon, label, tip, states: allowed }) => (
                            <button
                                key={command}
                                type="button"
                                class={joinedButtonClass}
                                title={T(tip)}
                                aria-label={T(tip)}
                                disabled={!allowed.includes(status.state ?? "")}
                                onClick={(e) => press(e, () => targetCommands(command))}>
                                <Icon size={"1rem" as any} />
                                <span class="truncate text-xs font-normal">{T(label)}</span>
                            </button>
                        ))}
                    </div>
                </div>
            </div>
        </PanelCard>
    )
}

const SpindlePanelElement = {
    id: "SpindlePanel",
    content: <SpindlePanel />,
    name: "CN36",
    icon: <SpindleIcon />,
    show: "showspindlepanel",
    onstart: "openspindleonstart",
    settingid: "spindle",
}

export { SpindlePanel, SpindlePanelElement }

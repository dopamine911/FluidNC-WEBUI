/*
 StatusCNC.js - ESP3D WebUI component file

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
import { SleepIcon, StatusIcon } from "../Icons"
import { T } from "../Translations"
import { useTargetContext, variablesList, JobCard } from "../../targets"
import { liveCodes, type Accessories } from "../../targets/CNC/FluidNC/liveState"
import { useTargetCommands } from "../../hooks"
import { stateFillClass } from "../Helpers"
import { PanelCard } from "./Card"
import { AxisRows, LiveValues, PinLights } from "./Dro"
import { press } from "./axisCommands"

type StreamStatus = {
    status?: string
    name?: string
    type?: string
    processed?: number
    total?: number
    code?: number
}

// What a stream other than an SD file does; a running file (type SD) has its own view: JobCard
const streamText = ({ status, name, type, processed, total }: StreamStatus): string => {
    if (!name) return T(status ?? "")
    const percent = total ? ((Number(processed) / Number(total)) * 100).toFixed(0) : processed
    return `${T(status ?? "")} (${type}) ${name} ${percent}%`
}

const MachineState: FunctionalComponent = () => {
    const { status, message, alarmCode, errorCode, streamStatus } = useTargetContext() as unknown as {
        status: { state?: string; code?: string }
        message?: string
        alarmCode: number
        errorCode: number
        streamStatus: StreamStatus
    }
    if (!status.state) return null
    // Hold and Door are explained by the banner, and by Resume in the top bar
    const code = status.code && !["Hold", "Door"].includes(status.state) && T(`${status.state}:${status.code}`)
    const details = [
        code,
        streamStatus.status && streamStatus.type != "SD" && streamText(streamStatus),
        message && T(message),
    ].filter(Boolean)
    const faults = [
        streamStatus.code && `${T("S22")}: ${streamStatus.code}`,
        // the text of an alarm is in the banner under the top bar
        alarmCode == 0 && errorCode != 0 && T(`error:${errorCode}`),
    ].filter(Boolean)
    return (
        <>
            {/* the state itself is in the top bar, except on the smallest screens */}
            <strong class={`min-[360px]:hidden px-3 py-1.5 rounded-box text-xl ${stateFillClass(status.state)}`}>
                {T(status.state)}
            </strong>
            {[...details, ...faults].map((text, index) => (
                <div key={String(text)} class={`text-sm wrap-anywhere ${index >= details.length ? "text-error" : ""}`}>
                    {text}
                </div>
            ))}
        </>
    )
}

type ModeDescriptor = { id: string; label: string; pre?: string }
type ModeValue = { value: string; pre?: string }

// Labels, not buttons: an M5 here looked like a way to stop the spindle (#97)
const ParserModes: FunctionalComponent = () => {
    const { states, accessories } = useTargetContext() as unknown as {
        states?: Record<string, ModeValue | ModeValue[]>
        accessories?: Accessories
    }
    if (!states?.motion_mode || !variablesList.modes) return null
    const modes = (variablesList.modes as ModeDescriptor[]).flatMap(({ id, label, pre }) => {
        const live = accessories && (liveCodes(accessories) as Record<string, string[] | undefined>)[id]
        if (live) return live.map((value) => ({ value, pre: undefined, tip: label }))
        const entry = states[id]
        if (!entry) return []
        if (Array.isArray(entry)) return entry.map((item) => ({ ...item, tip: item.value }))
        return [{ value: entry.value, pre, tip: label }]
    })
    return (
        <div role="group" aria-label={T("CN44")} class="flex flex-wrap gap-1">
            {modes.map(({ value, pre, tip }) => (
                <span key={`${tip}${value}`} class="badge badge-sm px-1.5 font-mono" title={T(tip)}>
                    {pre}
                    {value}
                </span>
            ))}
        </div>
    )
}

const StatusPanel: FunctionalComponent = () => {
    const { job } = useTargetContext()
    const { targetCommands } = useTargetCommands()
    // Quick Stop, Hold, Resume, Soft Reset and Unlock are in the top bar on every page (#47). No Sleep during a job
    const sleepButton = !job && (
        <button
            type="button"
            class="btn btn-sm btn-ghost gap-2"
            onClick={(e) => press(e, () => targetCommands("$SLP"))}>
            <SleepIcon size={"1rem" as any} />
            {T("CN43")}
        </button>
    )
    return (
        <PanelCard id="statusPanel" icon={<StatusIcon />} title={T("CN34")} controls={sleepButton} isFixed>
            <div class="flex flex-col gap-3 p-3">
                <MachineState />
                <JobCard />
                <AxisRows />
                <LiveValues />
                <PinLights />
                <ParserModes />
            </div>
        </PanelCard>
    )
}

const StatusPanelElement = {
    id: "statusPanel",
    content: <StatusPanel />,
    name: "CN34",
    icon: <StatusIcon />,
    show: "showstatuspanel",
    onstart: "openstatusonstart",
    settingid: "status",
}

export { StatusPanel, StatusPanelElement }

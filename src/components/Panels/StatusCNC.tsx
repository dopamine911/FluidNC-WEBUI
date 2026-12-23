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

import { Fragment } from "preact"
import type { FunctionalComponent, TargetedMouseEvent } from "preact"
import { T } from "../Translations"
import {
    panelBodyClass,
    statusCtrlsClass,
    extraControlClass,
    extraControlHeaderClass,
    extraControlValueClass,
    fieldGroupClass,
    fieldGroupSeparatorsClass,
    fieldGroupLabelClass,
    fieldGroupContentClass,
    statesButtonsContainerClass,
} from "./classes"
import { useUiContextFn } from "../../contexts"
import { useTargetContext, variablesList, JobCard } from "../../targets"
import { ButtonImg, Button } from "../Controls"
import { PanelCard } from "./Card"
import { AxisRows, LiveValues, PinLights } from "./Dro"
import { useTargetCommands } from "../../hooks"
import { stateFillClass } from "../Helpers"
import { Layers, Moon } from "preact-feather"

/*
 * Local const
 *
 */

type StreamStatus = {
    status?: string
    name?: string
    type?: string
    processed?: number
    total?: number
    code?: number
}

const StatusControls: FunctionalComponent = () => {
    const { status, message, alarmCode, errorCode, streamStatus } = useTargetContext() as unknown as {
        status: { state?: string; code?: number }
        message?: string
        alarmCode: number
        errorCode: number
        streamStatus: StreamStatus
    }
    if (!useUiContextFn.getValue("showstatuspanel")) return null
    return (
        <Fragment>
            {status.state && (
                <div class={statusCtrlsClass}>
                    <div class={`${extraControlClass} tooltip tooltip-bottom`} data-tip={T("CN34")}>
                        <div class={`${extraControlHeaderClass} text-[18px]! ${stateFillClass(status.state)}`}>
                            {T(status.state)}
                        </div>
                        {/* a running file (type SD) has its own view: JobCard */}
                        {streamStatus.status && streamStatus.type != "SD" && (
                            <div class={extraControlValueClass}>
                                {T(streamStatus.status)}
                                {streamStatus.name
                                    ? ` (${streamStatus.type}) ${streamStatus.name} ${
                                          streamStatus.total
                                              ? (
                                                    (Number(streamStatus.processed) / Number(streamStatus.total)) *
                                                    100
                                                ).toFixed(0)
                                              : streamStatus.processed
                                      }%`
                                    : ""}
                            </div>
                        )}
                        {streamStatus.code && (
                            <div class={`${extraControlValueClass} text-error!`}>
                                {T("S22")}
                                {`: ${streamStatus.code}`}
                            </div>
                        )}
                        {status.code && <div class={extraControlValueClass}>{T(`${status.state}:${status.code}`)}</div>}
                        {message && <div class={extraControlValueClass}>{T(message)}</div>}
                        {(alarmCode != 0 || errorCode != 0) && (
                            <div class={`${extraControlValueClass} text-error!`}>
                                {T(alarmCode != 0 ? `ALARM:${alarmCode}` : `error:${errorCode}`)}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </Fragment>
    )
}

type ModeDescriptor = { id: string; label: string; pre?: string }
type StatesMap = Record<string, { value: string; pre?: string } | Array<{ value: string; pre?: string }> | unknown>

const StatusPanel: FunctionalComponent = () => {
    const { states, job } = useTargetContext()
    const { targetCommands } = useTargetCommands()
    const id = "statusPanel"

    return (
        <PanelCard id={id} icon={<Layers />} title={T("CN34")}>
            <div class={panelBodyClass}>
                <StatusControls />
                <JobCard />
                <AxisRows />
                <LiveValues />
                <PinLights />

                {states && Object.keys(states).length > 0 && states["motion_mode"] && variablesList.modes && (
                    <fieldset class={`${fieldGroupClass} ${fieldGroupSeparatorsClass}`}>
                        <legend>
                            <label class={fieldGroupLabelClass}>{T("CN44")}</label>
                        </legend>
                        <div class={fieldGroupContentClass}>
                            <div class={statesButtonsContainerClass}>
                                {(variablesList.modes as ModeDescriptor[]).map((element) => {
                                    if ((states as StatesMap)[element.id]) {
                                        const stateEntry = (states as StatesMap)[element.id]
                                        if (Array.isArray(stateEntry)) {
                                            return (stateEntry as Array<{ value: string; pre?: string }>).map(
                                                (item) => {
                                                    return (
                                                        <Button
                                                            key={item.value}
                                                            m1
                                                            tooltip
                                                            data-tip={T(item.value)}
                                                            onClick={(e: TargetedMouseEvent<HTMLButtonElement>) => {
                                                                useUiContextFn.haptic()
                                                                e.currentTarget.blur()
                                                                //TBD if need to change value from here
                                                            }}>
                                                            {item.pre ? item.pre : null}
                                                            {item.value}
                                                        </Button>
                                                    )
                                                }
                                            )
                                        } else
                                            return (
                                                <Button
                                                    key={element.id}
                                                    m1
                                                    tooltip
                                                    data-tip={T(element.label)}
                                                    onClick={(e: TargetedMouseEvent<HTMLButtonElement>) => {
                                                        useUiContextFn.haptic()
                                                        e.currentTarget.blur()
                                                        //TBD if need to change value from here
                                                    }}>
                                                    {element.pre ? element.pre : null}
                                                    {(stateEntry as { value: string }).value}
                                                </Button>
                                            )
                                    }
                                    return null
                                })}
                            </div>
                        </div>
                    </fieldset>
                )}
                {/* Quick Stop, Hold, Resume, Soft Reset and Unlock are in the top bar on every page (#47).
                    No Sleep during a job: its place goes to the job's progress */}
                {!job && (
                    <div class="my-2 flex justify-center">
                        <ButtonImg
                            icon={<Moon />}
                            label={T("CN43")}
                            onClick={(e: TargetedMouseEvent<HTMLButtonElement>) => {
                                useUiContextFn.haptic()
                                e.currentTarget.blur()
                                targetCommands("$SLP")
                            }}
                        />
                    </div>
                )}
            </div>
        </PanelCard>
    )
}

const StatusPanelElement = {
    id: "statusPanel",
    content: <StatusPanel />,
    name: "CN34",
    icon: "Layers",
    show: "showstatuspanel",
    onstart: "openstatusonstart",
    settingid: "status",
}

export { StatusPanel, StatusPanelElement, StatusControls }

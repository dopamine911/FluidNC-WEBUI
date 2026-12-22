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
import type { FunctionalComponent, VNode, TargetedMouseEvent } from "preact"
import { T } from "../Translations"
import {
    panelClass,
    panelHeaderClass,
    panelTitleClass,
    panelControlsClass,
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
    pinBadgeClass,
    pinBadgeLabelClass,
} from "./classes"
import { useUiContextFn } from "../../contexts"
import { useTargetContext, variablesList } from "../../targets"
import { ButtonImg, Button, FullScreenButton, CloseButton, ContainerHelper } from "../Controls"
import { useTargetCommands } from "../../hooks"
import { Layers, Unlock, RefreshCcw, Moon, Play, Pause } from "preact-feather"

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
                    <div class={`${extraControlClass} tw:tooltip tw:tooltip-bottom`} data-tip={T("CN34")}>
                        <div
                            class={`${extraControlHeaderClass} tw:text-[18px]! ${
                                status.state == "Alarm" || status.state == "Error"
                                    ? "tw:text-error-content! tw:bg-error!"
                                    : status.state == "Door" || status.state == "Hold"
                                      ? "tw:text-warning-content! tw:bg-warning!"
                                      : status.state == "Sleep"
                                        ? "tw:text-base-100! tw:bg-base-content!"
                                        : ""
                            }`}>
                            {T(status.state)}
                        </div>
                        {streamStatus.status && (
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
                            <div class={`${extraControlValueClass} tw:text-error!`}>
                                {T("S22")}
                                {`: ${streamStatus.code}`}
                            </div>
                        )}
                        {status.code && <div class={extraControlValueClass}>{T(`${status.state}:${status.code}`)}</div>}
                        {message && <div class={extraControlValueClass}>{T(message)}</div>}
                        {(alarmCode != 0 || errorCode != 0) && (
                            <div class={`${extraControlValueClass} tw:text-error!`}>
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
type PinsStates = Record<string, boolean>
type StatesMap = Record<string, { value: string; pre?: string } | Array<{ value: string; pre?: string }> | unknown>

const StatusPanel: FunctionalComponent = () => {
    const {
        status,
        states,
        pinsStates,
        streamStatus: _streamStatus,
    } = useTargetContext() as unknown as {
        status: { state?: string }
        states: StatesMap
        pinsStates: PinsStates
        streamStatus: StreamStatus
    }
    const { targetCommands } = useTargetCommands()
    const id = "statusPanel"
    const buttonsList: Array<{
        name: string
        depend?: string[] | (() => boolean)
        buttons: Array<{
            cmd: string
            icon: VNode
            desc: string
            depend?: string[] | (() => boolean)
        }>
    }> = [
        {
            name: "CN40",
            buttons: [
                {
                    cmd: "$X",
                    icon: <Unlock />,
                    desc: T("CN42"),
                },
                {
                    cmd: "#SOFTRESET#",
                    icon: <RefreshCcw />,
                    desc: T("CN41"),
                },
                {
                    cmd: "$SLP",
                    icon: <Moon />,
                    desc: T("CN43"),
                },
                {
                    cmd: "#FEEDHOLD#",
                    icon: <Pause />,
                    desc: T("Hold"),
                    depend: ["Door", "Sleep", "Alarm", "Error", "Check", "Run", "Idle", "Home", "Jog", "Tool", "?"],
                },
                {
                    cmd: "#CYCLESTART#",
                    icon: <Play />,
                    desc: T("CN61"),
                    depend: ["Hold", "Tool"],
                },
            ],
        },
    ]

    return (
        <div class={`${panelClass} panel-dashboard`} id={id}>
            <ContainerHelper id={id} />
            <div class={panelHeaderClass}>
                <span class={panelTitleClass}>
                    <Layers />
                    <strong class="tw:truncate">{T("CN34")}</strong>
                </span>
                <span class={panelControlsClass}>
                    <span class="tw:h-full">
                        <FullScreenButton elementId={id} />
                        <CloseButton elementId={id} hideOnFullScreen={true} />
                    </span>
                </span>
            </div>
            <div class={panelBodyClass}>
                <StatusControls />
                {pinsStates && Object.keys(pinsStates).length > 0 && (
                    <fieldset class={`${fieldGroupClass} ${fieldGroupSeparatorsClass}`}>
                        <legend>
                            <label class={fieldGroupLabelClass}>{T("CN92")}</label>
                        </legend>
                        <div class={fieldGroupContentClass}>
                            <div class={statesButtonsContainerClass}>
                                {Object.keys(pinsStates).map((pin) => {
                                    return (
                                        <div key={pin} class={pinBadgeClass(pinsStates[pin])}>
                                            <div class={pinBadgeLabelClass(pinsStates[pin])}>{pin}</div>
                                        </div>
                                    )
                                })}
                            </div>
                        </div>
                    </fieldset>
                )}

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
                {buttonsList.map((list) => {
                    if (list.depend) {
                        if (list.depend) {
                            if (typeof list.depend === "function") {
                                if (!list.depend()) {
                                    return
                                }
                            } else if (!list.depend.includes(status.state || "")) return
                        }
                    }
                    return (
                        <fieldset key={list.name} class={`${fieldGroupClass} ${fieldGroupSeparatorsClass}`}>
                            <legend>
                                <label class={fieldGroupLabelClass}>{T(list.name)}</label>
                            </legend>
                            <div class={fieldGroupContentClass}>
                                <div class="tw:flex tw:w-full tw:items-center tw:justify-around tw:p-2.5">
                                    {list.buttons.map((button) => {
                                        if (button.depend) {
                                            if (typeof button.depend === "function") {
                                                if (!button.depend()) {
                                                    return
                                                }
                                            } else if (!button.depend.includes(status.state || "")) return
                                        }
                                        return (
                                            <ButtonImg
                                                key={button.desc}
                                                icon={button.icon}
                                                tooltip
                                                data-tip={T(button.desc)}
                                                onClick={(e: TargetedMouseEvent<HTMLButtonElement>) => {
                                                    useUiContextFn.haptic()
                                                    e.currentTarget.blur()
                                                    targetCommands(button.cmd)
                                                }}
                                            />
                                        )
                                    })}
                                </div>
                            </div>
                        </fieldset>
                    )
                })}
            </div>
        </div>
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

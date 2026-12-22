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

import { Fragment } from "preact"
import { Move, Home, ChevronDown, Edit3, StopCircle, MoreHorizontal } from "preact-feather"
import { useTargetCommands } from "../../hooks"
import { useUiContextFn, useModalsContext } from "../../contexts"
import { T } from "../Translations"
import { panelClass, panelHeaderClass, panelTitleClass, panelControlsClass } from "./classes"
import { menuListClass, menuItemClass } from "../Controls/menu"
import { Button, ButtonImg, FullScreenButton, CloseButton, ContainerHelper } from "../Controls"
import { useEffect, useState } from "preact/hooks"
import { showModal } from "../Modal"
import { useTargetContext } from "../../targets"

let currentFeedRate: Record<string, any> = {}
let currentJogDistanceXY: any = "-1"
let currentJogDistanceZ: any = "-1"
let currentAxis: string = "-1"

const feedList = ["XY", "Z", "A", "B", "C", "U", "V", "W"]
const selectableAxisLettersList = ["A", "B", "C", "U", "V", "W"]

/*
 * Local const
 *
 */
//A separate control to avoid the full panel to be updated when the positions are updated
interface PositionsControlsProps {
    onWPosClick: (letter: string, position: string) => void
}

const PositionsControls = ({ onWPosClick }: PositionsControlsProps) => {
    const { positions } = useTargetContext()
    const posLines = [
        ["x", "y", "z"],
        ["a", "b", "c"],
        ["u", "v", "w"],
    ] as const
    return (
        <Fragment>
            {posLines.map((line) => {
                if (typeof positions[line[0]] != "undefined" || typeof positions[`w${line[0]}`] != "undefined")
                    return (
                        <div key={line.join("")} class="tw:m-1 tw:flex tw:w-full tw:justify-evenly">
                            {line.map((letter) => {
                                if (
                                    (typeof positions[letter] != "undefined" ||
                                        typeof positions[`w${letter}`] != "undefined") &&
                                    useUiContextFn.getValue(`show${letter}`)
                                ) {
                                    return (
                                        <div
                                            key={letter}
                                            class="tw:min-w-[60px] tw:border tw:border-base-300 tw:rounded-[5px]">
                                            {typeof positions[letter] != "undefined" && (
                                                <Fragment>
                                                    <div class="tw:flex tw:justify-center tw:items-center tw:bg-base-200 tw:border-b tw:border-base-300 tw:text-[70%] tw:font-bold tw:text-primary">
                                                        MPos {letter.toUpperCase()}
                                                    </div>
                                                    <div class="tw:m-1 tw:flex tw:justify-center tw:items-center tw:text-[80%] tw:text-primary">
                                                        {positions[letter]}
                                                    </div>
                                                </Fragment>
                                            )}
                                            {typeof positions[`w${letter}`] != "undefined" && (
                                                <Fragment>
                                                    <div class="tw:flex tw:justify-center tw:items-center tw:bg-base-200 tw:border-b tw:border-base-300 tw:text-[70%] tw:font-bold tw:text-primary">
                                                        WPos {letter.toUpperCase()}
                                                    </div>
                                                    <div
                                                        class="tw:m-1 tw:flex tw:justify-center tw:items-center tw:text-[80%] tw:text-primary tw:cursor-pointer tw:transition-colors tw:duration-200 tw:hover:bg-primary/10 tw:active:bg-primary/20"
                                                        onClick={() => {
                                                            useUiContextFn.haptic()
                                                            onWPosClick(letter, positions[`w${letter}`])
                                                        }}>
                                                        {positions[`w${letter}`]}
                                                    </div>
                                                </Fragment>
                                            )}
                                        </div>
                                    )
                                }
                                return null
                            })}
                        </div>
                    )
                return null
            })}
        </Fragment>
    )
}

interface DistanceSelectorProps {
    name: string
    idPrefix: string
    values: number[]
    current: number | string
    onCheck: (e: any, distance: number) => void
}

// Jog step: daisyUI radio buttons in a vertical join (#31; was spectre-style .flatbtn labels)
const DistanceSelector = ({ name, idPrefix, values, current, onCheck }: DistanceSelectorProps) => (
    // tw:flex/flex-col: daisyUI's tooltip sets display:inline-block, which would beat the container's flex
    <div class="tw:tooltip tw:tooltip-left tw:flex tw:flex-col tw:justify-center tw:text-center" data-tip={T("CN18")}>
        <div class="tw:text-xs">mm</div>
        <div class="tw:join tw:join-vertical">
            {values.map((value) => (
                <input
                    key={value}
                    type="radio"
                    class="tw:join-item tw:btn tw:btn-sm tw:px-1"
                    id={`${idPrefix}${String(value).replace(".", "_")}`}
                    name={name}
                    value={String(value)}
                    aria-label={String(value)}
                    checked={current == value}
                    onClick={(e: any) => {
                        useUiContextFn.haptic()
                        onCheck(e, value)
                    }}
                />
            ))}
        </div>
    </div>
)

const JogPanel = () => {
    const { modals } = useModalsContext()
    const [currentSelectedAxis, setCurrentSelectedAxis] = useState(currentAxis)
    const { positions } = useTargetContext()
    const id = "jogPanel"

    const onChangeAxis = (e: any) => {
        let value = e.target ? e.target.value : e
        setCurrentSelectedAxis(value)
        currentAxis = value
    }

    const { targetCommands } = useTargetCommands()

    //Send Home command
    const sendHomeCommand = (axis: string) => {
        let selected_axis
        if (axis == "Axis") selected_axis = currentAxis
        else selected_axis = axis
        const cmd = useUiContextFn.getValue("homecmd").replace("#", selected_axis)
        targetCommands(cmd)
    }

    //Send Zero command
    const sendZeroCommand = (axis: string) => {
        let selected_axis: string
        if (axis == "Axis") selected_axis = `${currentAxis}0`
        else selected_axis = `${axis}0`
        if (axis.length == 0) {
            selected_axis = ""
            "xyzabcuvw".split("").reduce((acc, letter) => {
                if (positions[letter] || positions[`w${letter}`]) acc += selected_axis += ` ${letter.toUpperCase()}0`
                return acc
            }, "")
        }
        const cmd = useUiContextFn.getValue("zerocmd").replace("#", selected_axis.trim())
        targetCommands(cmd)
    }

    const sendMoveToCommand = (axis: string, targetPosition: string) => {
        let upperAxis = axis.toUpperCase()
        let selected_axis: string
        let feedrate =
            upperAxis.startsWith("X") || upperAxis.startsWith("Y")
                ? currentFeedRate["XY"]
                : upperAxis.startsWith("Z")
                  ? currentFeedRate["Z"]
                  : currentFeedRate[currentAxis]
        if (axis.startsWith("Axis")) selected_axis = axis.replace("Axis", currentAxis)
        else selected_axis = axis
        let cmd = `$J=G90 G21 ${selected_axis.toUpperCase()}${targetPosition} F${feedrate}`
        targetCommands(cmd)
    }

    const showMoveToDialog = (axis: string, currentPosition: string) => {
        let targetValue = currentPosition
        const axisUpper = axis.toUpperCase()
        showModal({
            modals,
            title: `Move to ${axisUpper} position`,
            button2: { text: T("S28") },
            button1: {
                cb: () => {
                    if (targetValue.length > 0 && !isNaN(parseFloat(targetValue))) {
                        sendMoveToCommand(axisUpper, targetValue)
                    }
                },
                text: T("S43"),
                id: "applyMoveToBtn",
            },
            icon: <Move />,
            id: "inputMoveTo",
            content: (
                <Fragment>
                    <div>{T("CN15")?.replace("$", axisUpper) || `Enter target ${axisUpper} position:`}</div>
                    <input
                        class="tw:input tw:w-full"
                        type="number"
                        step="0.01"
                        value={targetValue}
                        onInput={(e) => {
                            targetValue = (e.target as HTMLInputElement).value.trim()
                            const btn = document.getElementById("applyMoveToBtn") as HTMLButtonElement
                            if (btn) {
                                btn.disabled = targetValue.length === 0 || isNaN(targetValue as any)
                            }
                        }}
                    />
                </Fragment>
            ),
        })
    }

    const sendJogCommand = (axis: string) => {
        let selected_axis: string
        let distance: string | number
        let feedrate =
            axis.startsWith("X") || axis.startsWith("Y")
                ? currentFeedRate["XY"]
                : axis.startsWith("Z")
                  ? currentFeedRate["Z"]
                  : currentFeedRate[currentAxis]

        // Determine which distance to use based on axis
        if (axis.startsWith("X") || axis.startsWith("Y")) {
            distance = currentJogDistanceXY
        } else if (axis.startsWith("Z")) {
            distance = currentJogDistanceZ
        } else {
            distance = currentJogDistanceXY // Default for other axes
        }

        if (axis.startsWith("Axis")) selected_axis = axis.replace("Axis", currentAxis)
        else selected_axis = axis
        let cmd = `$J=G91 G21 ${selected_axis}${distance} F${feedrate}`
        targetCommands(cmd)
    }

    //click distance button
    const onCheckXY = (e: any, distance: number | string) => {
        e.target.blur()
        currentJogDistanceXY = distance
    }

    //click distance button for Z
    const onCheckZ = (e: any, distance: number | string) => {
        e.target.blur()
        currentJogDistanceZ = distance
    }

    //Set the current feedrate for axis
    const setFeedrate = (axis: string) => {
        let value = currentFeedRate[axis]
        let t
        if (axis == "XY") {
            t = T("CN2")
        } else {
            t = T("CN3").replace("$", axis)
        }
        showModal({
            modals,
            title: t,
            button2: { text: T("S28") },
            button1: {
                cb: () => {
                    if ((value.length > 0.1) as any) currentFeedRate[axis] = value
                },
                text: T("S43"),
                id: "applyFrBtn",
            },
            icon: <Edit3 />,
            id: "inputFeedrate",
            content: (
                <Fragment>
                    <div>{t}</div>
                    <input
                        class="tw:input tw:w-full"
                        type="number"
                        step="0.1"
                        value={value}
                        onInput={(e) => {
                            value = (e.target as HTMLInputElement).value.trim()
                            const btn = document.getElementById("applyFrBtn") as HTMLButtonElement
                            if (parseFloat(value) < 0.1) {
                                if (btn) {
                                    btn.disabled = true
                                }
                            } else {
                                if (btn) {
                                    btn.disabled = false
                                }
                            }
                        }}
                    />
                </Fragment>
            ),
        })
    }

    // Axis selector for additional axes (A, B, C, U, V, W)
    const selectorBtn = (type: string) => {
        if (type == "prev" || type == "next") {
            const axisList = selectableAxisLettersList.reduce((acc: string[], letter) => {
                if (
                    (positions[letter.toLowerCase()] || positions[`w${letter.toLowerCase()}`]) &&
                    useUiContextFn.getValue(`show${[letter.toLowerCase()]}`)
                ) {
                    acc.push(letter)
                }

                return acc
            }, [])

            if (axisList.length > 1) {
                let index = axisList.indexOf(currentAxis)
                if (type == "next") {
                    index++
                    if (index >= axisList.length) index = 0
                } else {
                    index--
                    if (index < 0) index = axisList.length - 1
                }

                // index wrapped into 0..length-1 above
                const axis = axisList[index]
                const selectElement = document.getElementById("selectAxisList") as HTMLSelectElement
                if (selectElement && axis) {
                    selectElement.value = axis
                    onChangeAxis(axis)
                }
            }
        }
    }

    useEffect(() => {
        if (currentJogDistanceXY == "-1") {
            currentJogDistanceXY = useUiContextFn.getValue("jogdistancedefault")
        }
        if (currentJogDistanceZ == "-1") {
            currentJogDistanceZ = useUiContextFn.getValue("zjogdistancedefault") || "10"
        }

        if (currentAxis == "-1") {
            feedList.forEach((letter) => {
                if (!currentFeedRate[letter]) {
                    currentFeedRate[letter] = useUiContextFn.getValue(`${letter.toLowerCase()}feedrate`)
                }
                feedList.forEach((letter) => {
                    if (!(letter == "XY" || letter == "Z")) {
                        if (
                            currentAxis == "-1" &&
                            useUiContextFn.getValue(`show${letter.toLowerCase()}`) &&
                            (positions[letter.toLowerCase()] || positions[`w${letter.toLowerCase()}`])
                        ) {
                            currentAxis = letter
                        }
                    }
                })
            })
            setCurrentSelectedAxis(currentAxis)
        }
    })

    return (
        <div class={`${panelClass} panel-dashboard`} id={id}>
            <ContainerHelper id={id} />
            <div class={panelHeaderClass}>
                <span class={panelTitleClass}>
                    <Move />
                    <strong class="tw:truncate">{T("S66")}</strong>
                </span>
                <span class={panelControlsClass}>
                    <span class="tw:h-full">
                        <div class="tw:dropdown tw:dropdown-end">
                            {/* "dropdown-toggle" is a hook for disableNode (Helpers/components.tsx) */}
                            <span class="dropdown-toggle tw:btn tw:btn-xs tw:btn-ghost tw:m-1" tabIndex={0}>
                                <ChevronDown size={"0.8rem" as any} />
                            </span>

                            <ul tabIndex={0} class={menuListClass}>
                                {feedList.map((letter) => {
                                    let help
                                    let condition = false
                                    if (letter.length == 2) {
                                        help = T("CN2")
                                        condition =
                                            (useUiContextFn.getValue("showx") && (positions.x || positions.wx)) ||
                                            (useUiContextFn.getValue("showy") && (positions.y || positions.wy))
                                    } else {
                                        help = T("CN3").replace("$", letter)
                                        condition =
                                            (positions[letter.toLowerCase()] ||
                                                positions[`w${letter.toLowerCase()}`]) &&
                                            useUiContextFn.getValue(`show${letter.toLowerCase()}`)
                                    }
                                    if (condition)
                                        return (
                                            <li key={letter}>
                                                <div
                                                    class={menuItemClass}
                                                    onClick={(_e: any) => {
                                                        useUiContextFn.haptic()
                                                        setFeedrate(letter)
                                                    }}>
                                                    <span class="tw:truncate">{help}</span>
                                                </div>
                                            </li>
                                        )
                                    return null
                                })}
                            </ul>
                        </div>
                        <FullScreenButton elementId={id} />
                        <CloseButton elementId={id} hideOnFullScreen={true} />
                    </span>
                </span>
            </div>
            <div class="tw:m-1 tw:flex tw:flex-col tw:justify-evenly tw:items-center tw:w-full tw:h-full">
                <PositionsControls onWPosClick={showMoveToDialog} />
                <div class="tw:m-1">
                    <div class="tw:flex tw:justify-between tw:gap-2">
                        {/* XY Group */}
                        <div class="tw:flex tw:border tw:border-base-300 tw:rounded-[5px]">
                            {/* X and Y axes with shared distance selector */}
                            {["X", "Y"].map((letter) => {
                                if (
                                    (positions[letter.toLowerCase()] || positions[`w${letter.toLowerCase()}`]) &&
                                    useUiContextFn.getValue(`show${letter.toLowerCase()}`)
                                ) {
                                    return (
                                        <div
                                            key={letter}
                                            class="tw:m-1 tw:flex tw:flex-col tw:justify-between tw:max-[400px]:[&_.m-2]:m-[8px_4px]!">
                                            <Button
                                                m2
                                                sm
                                                class="tw:px-2"
                                                tooltip
                                                data-tip={T("CN12")}
                                                id={`btn+${letter}`}
                                                onClick={(e: any) => {
                                                    useUiContextFn.haptic()
                                                    ;(e.target as HTMLElement).blur()
                                                    sendJogCommand(`${letter}+`)
                                                }}>
                                                +{letter}
                                            </Button>
                                            {useUiContextFn.getValue("homesingleaxis") && (
                                                <Button
                                                    m2
                                                    sm
                                                    class="tw:px-2"
                                                    tooltip
                                                    data-tip={T("CN10")}
                                                    id={`btnH${letter}`}
                                                    onClick={(e: any) => {
                                                        useUiContextFn.haptic()
                                                        ;(e.target as HTMLElement).blur()
                                                        sendHomeCommand(letter)
                                                    }}>
                                                    <Home size={"1rem" as any} />
                                                    <span class="tw:text-[0.8em]">{letter.toLowerCase()}</span>
                                                </Button>
                                            )}

                                            <Button
                                                m2
                                                sm
                                                class="tw:px-2"
                                                tooltip
                                                data-tip={T("CN19")}
                                                id={`btnZ${letter}`}
                                                onClick={(e: any) => {
                                                    useUiContextFn.haptic()
                                                    ;(e.target as HTMLElement).blur()
                                                    sendZeroCommand(letter)
                                                }}>
                                                &Oslash;
                                                <span class="tw:text-[0.8em]">{letter.toLowerCase()}</span>
                                            </Button>
                                            <Button
                                                m2
                                                sm
                                                class="tw:px-2"
                                                tooltip
                                                data-tip={T("CN13")}
                                                id={`btn-${letter}`}
                                                onClick={(e: any) => {
                                                    useUiContextFn.haptic()
                                                    ;(e.target as HTMLElement).blur()
                                                    sendJogCommand(`${letter}-`)
                                                }}>
                                                -{letter}
                                            </Button>
                                        </div>
                                    )
                                }
                                return null
                            })}
                            {/* XY Distance Selector */}
                            <div class="tw:m-1 tw:p-2 tw:flex tw:flex-col tw:justify-between">
                                <DistanceSelector
                                    name="select_distance_xy"
                                    idPrefix="move_xy_"
                                    values={[100, 50, 10, 1, 0.1]}
                                    current={currentJogDistanceXY}
                                    onCheck={onCheckXY}
                                />
                            </div>
                        </div>

                        {/* Z axis with its own distance selector */}
                        {(positions.z || positions.wz) && useUiContextFn.getValue("showz") && (
                            <div class="tw:flex tw:border tw:border-base-300 tw:rounded-[5px]">
                                <div class="tw:m-1 tw:flex tw:flex-col tw:justify-between tw:max-[400px]:[&_.m-2]:m-[8px_4px]!">
                                    <Button
                                        m2
                                        sm
                                        class="tw:px-2"
                                        tooltip
                                        data-tip={T("CN12")}
                                        id="btn+Z"
                                        onClick={(e: any) => {
                                            useUiContextFn.haptic()
                                            ;(e.target as HTMLElement).blur()
                                            sendJogCommand("Z+")
                                        }}>
                                        +Z
                                    </Button>
                                    {useUiContextFn.getValue("homesingleaxis") && (
                                        <Button
                                            m2
                                            sm
                                            class="tw:px-2"
                                            tooltip
                                            data-tip={T("CN10")}
                                            id="btnHZ"
                                            onClick={(e: any) => {
                                                useUiContextFn.haptic()
                                                ;(e.target as HTMLElement).blur()
                                                sendHomeCommand("Z")
                                            }}>
                                            <Home size={"1rem" as any} />
                                            <span class="tw:text-[0.8em]">z</span>
                                        </Button>
                                    )}
                                    <Button
                                        m2
                                        sm
                                        class="tw:px-2"
                                        tooltip
                                        data-tip={T("CN19")}
                                        id="btnZZ"
                                        onClick={(e: any) => {
                                            useUiContextFn.haptic()
                                            ;(e.target as HTMLElement).blur()
                                            sendZeroCommand("Z")
                                        }}>
                                        &Oslash;
                                        <span class="tw:text-[0.8em]">z</span>
                                    </Button>
                                    <Button
                                        m2
                                        sm
                                        class="tw:px-2"
                                        tooltip
                                        data-tip={T("CN13")}
                                        id="btn-Z"
                                        onClick={(e: any) => {
                                            useUiContextFn.haptic()
                                            ;(e.target as HTMLElement).blur()
                                            sendJogCommand("Z-")
                                        }}>
                                        -Z
                                    </Button>
                                </div>
                                {/* Z Distance Selector */}
                                <div class="tw:m-1 tw:p-2 tw:flex tw:flex-col tw:justify-between">
                                    <DistanceSelector
                                        name="select_distance_z"
                                        idPrefix="move_z_"
                                        values={[50, 25, 10, 1, 0.1]}
                                        current={currentJogDistanceZ}
                                        onCheck={onCheckZ}
                                    />
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {selectableAxisLettersList.reduce((acc, letter) => {
                    if (
                        useUiContextFn.getValue(`show${letter.toLowerCase()}`) &&
                        (positions[letter.toLowerCase()] || positions[`w${letter.toLowerCase()}`])
                    )
                        acc = true
                    return acc
                }, false as boolean) && (
                    <div class="tw:m-1 tw:flex tw:justify-between">
                        <div
                            class="tw:hidden"
                            id="btnaxisSel+"
                            onClick={() => {
                                selectorBtn("next")
                            }}
                        />
                        <div
                            class="tw:hidden"
                            id="btnaxisSel-"
                            onClick={() => {
                                selectorBtn("prev")
                            }}
                        />
                        <div class="tw:m-2">
                            <select
                                id="selectAxisList"
                                class="tw:select tw:select-sm tw:w-auto"
                                onChange={(e: any) => {
                                    onChangeAxis(e)
                                }}
                                value={currentSelectedAxis}>
                                {selectableAxisLettersList.map((letter) => {
                                    if (
                                        (positions[letter.toLowerCase()] || positions[`w${letter.toLowerCase()}`]) &&
                                        useUiContextFn.getValue(`show${letter.toLowerCase()}`)
                                    )
                                        return (
                                            <option key={letter} value={letter}>
                                                {letter}
                                            </option>
                                        )
                                    return null
                                })}
                            </select>
                        </div>
                        <Button
                            m2
                            sm
                            class="tw:px-2"
                            tooltip
                            data-tip={T("CN12")}
                            id="btn+axis"
                            onClick={(e: any) => {
                                useUiContextFn.haptic()
                                ;(e.target as HTMLElement).blur()
                                sendJogCommand("Axis+")
                            }}>
                            +{currentSelectedAxis}
                        </Button>
                        {useUiContextFn.getValue("homesingleaxis") && (
                            <Button
                                m2
                                sm
                                class="tw:px-2"
                                tooltip
                                data-tip={T("CN10")}
                                id="btnHaxis"
                                onClick={(e: any) => {
                                    useUiContextFn.haptic()
                                    ;(e.target as HTMLElement).blur()
                                    sendHomeCommand("Axis")
                                }}>
                                <Home size={"1rem" as any} />
                                <span class="tw:text-[0.8em]">{currentSelectedAxis}</span>
                            </Button>
                        )}

                        <Button
                            m2
                            sm
                            class="tw:px-2"
                            tooltip
                            data-tip={T("CN19")}
                            id="btnZaxis"
                            onClick={(e: any) => {
                                useUiContextFn.haptic()
                                ;(e.target as HTMLElement).blur()
                                sendZeroCommand("Axis")
                            }}>
                            &Oslash;
                            <span class="tw:text-[0.8em]">{currentSelectedAxis}</span>
                        </Button>
                        <Button
                            m2
                            sm
                            class="tw:px-2"
                            tooltip
                            data-tip={T("CN13")}
                            id="btn-axis"
                            onClick={(e: any) => {
                                useUiContextFn.haptic()
                                ;(e.target as HTMLElement).blur()
                                sendJogCommand("Axis-")
                            }}>
                            -{currentSelectedAxis}
                        </Button>
                    </div>
                )}
                {(positions.x ||
                    positions.wx ||
                    positions.y ||
                    positions.wy ||
                    positions.z ||
                    positions.wz ||
                    positions.a ||
                    positions.wa ||
                    positions.b ||
                    positions.wb ||
                    positions.c ||
                    positions.wc) && (
                    <div>
                        <Button
                            m1
                            sm
                            class="tw:px-2"
                            tooltip
                            data-tip={T("CN21")}
                            id="btnHAll"
                            onClick={(e: any) => {
                                useUiContextFn.haptic()
                                ;(e.target as HTMLElement).blur()
                                sendHomeCommand("")
                            }}>
                            <Home />
                            <MoreHorizontal />
                        </Button>
                        <Button
                            m1
                            sm
                            class="tw:px-2"
                            tooltip
                            data-tip={T("CN20")}
                            id="btnZAll"
                            onClick={(e: any) => {
                                useUiContextFn.haptic()
                                ;(e.target as HTMLElement).blur()
                                sendZeroCommand("")
                            }}>
                            <label class="tw:align-top tw:text-[28px]">&Oslash;</label>
                            <MoreHorizontal />
                        </Button>
                        <ButtonImg
                            m1
                            sm
                            className="tw:px-2"
                            tooltip
                            label={T("CN23")}
                            id="btnStop"
                            icon={
                                <span class="tw:text-error">
                                    <StopCircle />
                                </span>
                            }
                            data-tip={T("CN23")}
                            onClick={(e: any) => {
                                useUiContextFn.haptic()
                                ;(e.target as HTMLElement).blur()
                                const cmds = useUiContextFn.getValue("jogstopcmd")
                                targetCommands(cmds, ";")
                            }}
                        />
                    </div>
                )}
            </div>
        </div>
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

export { JogPanel, JogPanelElement, PositionsControls }

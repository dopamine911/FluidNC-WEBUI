/*
ProbeCNC.js - ESP3D WebUI component file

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
import { useEffect, useState } from "preact/hooks"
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
    pinBadgeClass,
    pinBadgeLabelClass,
} from "./classes"
import { Underline } from "preact-feather"
import { useUiContextFn, useSettingsContext, useToastsContext } from "../../contexts"
import { useTargetContext, variablesList, eventsList } from "../../targets"
import { ButtonImg, Field } from "../Controls"
import { PanelCard } from "./Card"
import { useMachineLocks } from "./axisCommands"
import { isFieldValid, probeMove, waitForProbe } from "./probing"
import { checkDependencies } from "../Helpers"
import { useTargetCommands } from "../../hooks"

/*
 * Local const
 *
 */

type NumberValue = { current: number }
type StringValue = { current: string }
const maxprobe = {} as Partial<NumberValue>
const probefeedrate = {} as Partial<NumberValue>
const probethickness = {} as Partial<NumberValue>
const proberetract = {} as Partial<NumberValue>
const probetype = {} as Partial<StringValue>
const probeaxis = {} as Partial<StringValue>
// outside the panel: a probe goes on when another page is opened
const lastProbe = { isRunning: false, isFailed: false }

const ProbeControls: FunctionalComponent = () => {
    const { gcodeParameters, pinsStates } = useTargetContext() as any
    if (!useUiContextFn.getValue("showprobepanel")) return null
    return (
        <Fragment>
            <div class={statusCtrlsClass}>
                <div class={`${extraControlClass} tooltip tooltip-bottom`} data-tip={T("CN103")}>
                    <div class={extraControlHeaderClass}>{T("CN104")}</div>
                    <div class={extraControlValueClass}>
                        {gcodeParameters.PRB ? T(gcodeParameters.PRB.success ? "CN101" : "CN102") : "?"}
                    </div>
                    {pinsStates && (
                        <div class={extraControlValueClass}>
                            <div class={pinBadgeClass(pinsStates.P)}>
                                <div class={pinBadgeLabelClass(pinsStates.P)}>P</div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </Fragment>
    )
}

type ProbeInputElement = {
    id: string
    type: string
    label: string
    append?: string
    options?: { value: string | number; depend?: Parameters<typeof checkDependencies>[0] }[]
    min?: number
    max?: number
    step?: number
    variableName?: string
    value: { current: string | number }
}

// onChange: the panel has to know, it owns the Probe button
const ProbeInputField: FunctionalComponent<{ element: ProbeInputElement; onChange: () => void }> = ({
    element,
    onChange,
}) => {
    const { interfaceSettings, connectionSettings } = useSettingsContext()
    //we won't handle modified state just handle error
    //too many user cases where changing value to show button is not suitable
    const [validation, setvalidation] = useState({
        message: null,
        valid: true,
        modified: false,
    })

    const generateValidation = () => {
        if (element.type === "select") {
            const options = filterOptions(element.options) ?? []
            if (-1 == options.findIndex((item) => item.value == element.value.current)) {
                const [first] = options
                if (first) {
                    element.value.current = first.value
                }
            }
        }
        //No error message to keep all control aligned
        return { message: null, valid: isFieldValid(element), modified: false }
    }

    const filterOptions = (options: ProbeInputElement["options"]) => {
        if (options)
            return options.filter((option) => {
                return checkDependencies(option.depend, interfaceSettings.current.settings, connectionSettings.current)
            })
        return options
    }

    return (
        <Field
            inline
            id={element.id}
            type={element.type}
            label={T(element.label)}
            append={element.append}
            options={filterOptions(element.options)}
            min={element.min}
            max={element.max}
            step={element.step}
            value={element.value.current}
            setValue={(val: string | number, update = false) => {
                if (!update) {
                    element.value.current = val
                }
                const validationObj = generateValidation()
                setvalidation(validationObj)
                onChange()
                if (validationObj.valid && element.variableName) {
                    variablesList.addCommand({
                        name: element.variableName,
                        value: element.value.current,
                    })
                }
            }}
            validation={validation}
        />
    )
}

const ProbePanel: FunctionalComponent = () => {
    const { targetCommands } = useTargetCommands()
    const { locked } = useMachineLocks()
    const { toasts } = useToastsContext()
    const [, setUpdates] = useState(0)
    const update = (): void => setUpdates((count) => count + 1)
    const id = "ProbePanel"

    useEffect(() => {
        eventsList.on("probeEnd", update)
        return () => eventsList.off("probeEnd", update)
    }, [])

    if (typeof maxprobe.current === "undefined") {
        maxprobe.current = useUiContextFn.getValue("maxprobe")
    }
    if (typeof probefeedrate.current === "undefined") {
        probefeedrate.current = useUiContextFn.getValue("probefeedrate")
    }
    if (typeof probethickness.current === "undefined") {
        probethickness.current = useUiContextFn.getValue("probethickness")
    }
    if (typeof proberetract.current === "undefined") {
        proberetract.current = useUiContextFn.getValue("proberetract")
    }
    if (typeof probetype.current === "undefined") {
        probetype.current = "G38.2"
    }
    if (typeof probeaxis.current === "undefined") {
        probeaxis.current = "Z"
    }

    const hasError = (): boolean =>
        !probe_controls.every(({ controls }) =>
            controls.every(({ elements }) => (elements as ProbeInputElement[]).every(isFieldValid))
        )

    const probe = (): void => {
        if (lastProbe.isRunning || hasError()) return
        const { current: distance = 0 } = maxprobe
        const { current: feed = 1 } = probefeedrate
        const { current: type = "G38.2" } = probetype
        const { current: axis = "Z" } = probeaxis
        // the values of this click: the fields can be edited while the machine probes
        const followUp: string[] = useUiContextFn
            .getValue("probepostcommand")
            .replaceAll("#selected_axis#", axis)
            .replaceAll("#probe_thickness#", String(probethickness.current))
            .replaceAll("#probe_retract#", String(proberetract.current))
            .split(";")
        lastProbe.isRunning = true
        lastProbe.isFailed = false
        update()
        // the time the whole distance takes, and 30 s for everything else
        const timeout = (Number(distance) / Number(feed)) * 60000 + 30000
        const fail = waitForProbe(eventsList, timeout, (isTouched) => {
            lastProbe.isRunning = false
            lastProbe.isFailed = !isTouched
            // zero and retract only after a touch (#82)
            if (isTouched) targetCommands(["G90", ...followUp])
            else toasts.addToast({ content: T("S286"), type: "error" })
            eventsList.emit("probeEnd", isTouched)
        })
        targetCommands(probeMove(type, axis, distance, feed), undefined, undefined, { onFail: fail })
    }

    const probe_controls = [
        {
            label: "",
            id: "probe_group",
            controls: [
                {
                    id: "probe_type",
                    elements: [
                        {
                            id: "probe_axis",
                            type: "select",
                            label: "CN99",
                            tooltip: "CN98",
                            options: [
                                {
                                    label: "X",
                                    value: "X",
                                    depend: [
                                        { id: "showx", value: true },
                                        {
                                            connection_id: "Axisletters",
                                            contains: "X",
                                        },
                                    ],
                                },
                                {
                                    label: "Y",
                                    value: "Y",
                                    depend: [
                                        { id: "showy", value: true },
                                        {
                                            connection_id: "Axisletters",
                                            contains: "Y",
                                        },
                                    ],
                                },
                                {
                                    label: "Z",
                                    value: "Z",
                                    depend: [
                                        { id: "showz", value: true },
                                        {
                                            connection_id: "Axisletters",
                                            contains: "Z",
                                        },
                                    ],
                                },
                                {
                                    label: "A",
                                    value: "A",
                                    depend: [
                                        { id: "showa", value: true },
                                        {
                                            connection_id: "Axisletters",
                                            contains: "A",
                                        },
                                    ],
                                },
                                {
                                    label: "B",
                                    value: "B",
                                    depend: [
                                        { id: "showb", value: true },
                                        {
                                            connection_id: "Axisletters",
                                            contains: "B",
                                        },
                                    ],
                                },
                                {
                                    label: "C",
                                    value: "C",
                                    depend: [
                                        { id: "showc", value: true },
                                        {
                                            connection_id: "Axisletters",
                                            contains: "C",
                                        },
                                    ],
                                },
                                {
                                    label: "U",
                                    value: "U",
                                    depend: [
                                        { id: "showu", value: true },
                                        {
                                            connection_id: "Axisletters",
                                            contains: "U",
                                        },
                                    ],
                                },
                                {
                                    label: "V",
                                    value: "V",
                                    depend: [
                                        { id: "showv", value: true },
                                        {
                                            connection_id: "Axisletters",
                                            contains: "V",
                                        },
                                    ],
                                },
                                {
                                    label: "W",
                                    value: "W",
                                    depend: [
                                        { id: "showw", value: true },
                                        {
                                            connection_id: "Axisletters",
                                            contains: "W",
                                        },
                                    ],
                                },
                            ],

                            value: probeaxis,
                            variableName: "#selected_axis#",
                        },
                        {
                            id: "probe_type",
                            type: "select",
                            label: "CN98",
                            tooltip: "CN98",
                            options: [
                                { label: "G38.2", value: "G38.2" },
                                { label: "G38.3", value: "G38.3" },
                                { label: "G38.4", value: "G38.4" },
                                { label: "G38.5", value: "G38.5" },
                            ],
                            value: probetype,
                        },
                    ],
                },
                {
                    id: "probe_max",
                    elements: [
                        {
                            id: "probe_max_distance",
                            type: "number",
                            label: "CN93",
                            tooltip: "CN93",
                            min: 1,
                            value: maxprobe,
                            append: "CN96",
                        },
                    ],
                },

                {
                    id: "probe_feedrate",
                    elements: [
                        {
                            id: "probe_feedrate",
                            type: "number",
                            label: "CN9",
                            tooltip: "CN9",
                            append: "CN1",
                            min: 1,
                            value: probefeedrate,
                        },
                    ],
                },
                {
                    id: "probe_thickness",
                    elements: [
                        {
                            id: "probe_thickness",
                            type: "number",
                            label: "CN94",
                            tooltip: "CN94",
                            min: 0,
                            step: useUiContextFn.getElement("probethickness").step,
                            value: probethickness,
                            append: "CN96",
                            variableName: "#probe_thickness#",
                        },
                    ],
                },
                {
                    id: "probe_retract",
                    elements: [
                        {
                            id: "probe_retract",
                            type: "number",
                            label: "CN200",
                            tooltip: "CN200",
                            min: 0,
                            step: useUiContextFn.getElement("proberetract").step,
                            value: proberetract,
                            append: "CN96",
                            variableName: "#probe_retract#",
                        },
                    ],
                },
                {
                    id: "spacer",
                    elements: [
                        {
                            id: "spacer",
                            type: "m2",
                        },
                    ],
                },
                {
                    id: "probe_buttons",
                    elements: [
                        {
                            id: "probe_button",
                            m2: true,
                            icon: <Underline />,
                            type: "button",
                            label: "CN37",
                            tooltip: "CN100",
                            onclick: (e: TargetedMouseEvent<HTMLButtonElement>) => {
                                e.currentTarget.blur()
                                useUiContextFn.haptic()
                                probe()
                            },
                        },
                    ],
                },
            ],
        },
    ]

    return (
        <PanelCard id={id} icon={<Underline />} title={T("CN37")}>
            <div class={panelBodyClass}>
                <ProbeControls />
                {lastProbe.isFailed && <div class="mt-2 text-center text-sm text-error">{T("S286")}</div>}
                {probe_controls.map((block) => {
                    return (
                        <fieldset
                            key={block.id}
                            class={
                                block.label.length > 0
                                    ? `${fieldGroupClass} ${fieldGroupSeparatorsClass}`
                                    : fieldGroupClass
                            }>
                            <legend>
                                {block.label.length > 0 && <label class={fieldGroupLabelClass}>{T(block.label)}</label>}
                            </legend>

                            <div class={`${fieldGroupContentClass} text-base-content`}>
                                {block.controls.map((control) => {
                                    return (
                                        <div key={control.id} class={statesButtonsContainerClass}>
                                            {control.elements.map((element: any) => {
                                                if (element.type === "m2") {
                                                    return <div key={element.id} class="m-2" />
                                                } else if (element.type === "button") {
                                                    return (
                                                        <ButtonImg
                                                            key={element.id}
                                                            label={T(element.label)}
                                                            // sent now it would wait for the job's end (#97)
                                                            disabled={locked || lastProbe.isRunning || hasError()}
                                                            icon={element.icon}
                                                            tooltip
                                                            iconRight={element.iconRight}
                                                            data-tip={T(element.tooltip)}
                                                            mode={element.mode}
                                                            useinput={element.useinput}
                                                            onclick={element.onclick}
                                                        />
                                                    )
                                                } else {
                                                    return (
                                                        <ProbeInputField
                                                            key={element.id}
                                                            element={element}
                                                            onChange={update}
                                                        />
                                                    )
                                                }
                                            })}
                                        </div>
                                    )
                                })}
                            </div>
                        </fieldset>
                    )
                })}
            </div>
        </PanelCard>
    )
}

const ProbePanelElement = {
    id: "ProbePanel",
    content: <ProbePanel />,
    name: "CN37",
    icon: "Underline",
    show: "showprobepanel",
    onstart: "openprobeonstart",
    settingid: "probe",
}

export { ProbePanel, ProbePanelElement, ProbeControls }

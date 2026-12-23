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

import type { FunctionalComponent } from "preact"
import { useEffect, useState } from "preact/hooks"
import { Underline } from "preact-feather"
import { T } from "../Translations"
import { useUiContextFn, useSettingsContext, useToastsContext } from "../../contexts"
import { useTargetContext, eventsList } from "../../targets"
import { useTargetCommands } from "../../hooks"
import { checkDependencies } from "../Helpers"
import { PanelCard } from "./Card"
import { NumberField, SelectField, type FieldValue } from "./PanelField"
import { press, useMachineLocks } from "./axisCommands"
import { isFieldValid, probeMove, waitForProbe } from "./probing"

// kept while the card is closed, until the page reloads; before that the preferences apply
const maxprobe: FieldValue = {}
const probefeedrate: FieldValue = {}
const probethickness: FieldValue = {}
const proberetract: FieldValue = {}
const probetype: FieldValue = { current: "G38.2" }
const probeaxis: FieldValue = { current: "Z" }
const probeTypes = ["G38.2", "G38.3", "G38.4", "G38.5"]
const axisLetters = ["X", "Y", "Z", "A", "B", "C", "U", "V", "W"]
// outside the panel: a probe goes on when another page is opened
const lastProbe = { isRunning: false, isFailed: false }

const ProbePanel: FunctionalComponent = () => {
    const { gcodeParameters, pinsStates } = useTargetContext() as any
    const { interfaceSettings, connectionSettings } = useSettingsContext()
    const { targetCommands } = useTargetCommands()
    const { locked } = useMachineLocks()
    const { toasts } = useToastsContext()
    const [, setUpdates] = useState(0)
    const update = (): void => setUpdates((count) => count + 1)

    useEffect(() => {
        eventsList.on("probeEnd", update)
        return () => eventsList.off("probeEnd", update)
    }, [])

    maxprobe.current ??= useUiContextFn.getValue("maxprobe")
    probefeedrate.current ??= useUiContextFn.getValue("probefeedrate")
    probethickness.current ??= useUiContextFn.getValue("probethickness")
    proberetract.current ??= useUiContextFn.getValue("proberetract")

    // shown in the settings and reported by the machine
    const axes = axisLetters.filter((letter) =>
        checkDependencies(
            [
                { id: `show${letter.toLowerCase()}`, value: true },
                { connection_id: "Axisletters", contains: letter },
            ],
            interfaceSettings.current.settings,
            connectionSettings.current
        )
    )

    const numberFields = [
        { id: "probe_max_distance", label: "CN93", unit: "CN96", value: maxprobe, min: 1 },
        { id: "probe_feedrate", label: "CN9", unit: "CN1", value: probefeedrate, min: 1 },
        {
            id: "probe_thickness",
            label: "CN94",
            unit: "CN96",
            value: probethickness,
            min: 0,
            step: useUiContextFn.getElement("probethickness").step,
            variableName: "#probe_thickness#",
        },
        {
            id: "probe_retract",
            label: "CN200",
            unit: "CN96",
            value: proberetract,
            min: 0,
            step: useUiContextFn.getElement("proberetract").step,
            variableName: "#probe_retract#",
        },
    ]
    const hasError = (): boolean => !numberFields.every((field) => isFieldValid({ type: "number", ...field }))

    const probe = (): void => {
        if (lastProbe.isRunning || hasError()) return
        const { current: distance = 0 } = maxprobe
        const { current: feed = 1 } = probefeedrate
        const type = String(probetype.current)
        const axis = String(probeaxis.current)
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

    const { PRB: result } = gcodeParameters
    const isTouching = Boolean(pinsStates?.P)

    return (
        <PanelCard id="ProbePanel" icon={<Underline />} title={T("CN37")}>
            <div class="flex flex-col gap-3 p-3">
                <div class="grid grid-cols-2 gap-x-3 gap-y-2">
                    <SelectField
                        id="probe_type"
                        label="CN98"
                        value={probetype}
                        options={probeTypes}
                        onChange={update}
                    />
                    <SelectField
                        id="probe_axis"
                        label="CN99"
                        value={probeaxis}
                        options={axes}
                        variableName="#selected_axis#"
                        onChange={update}
                    />
                    {numberFields.map((field) => (
                        <NumberField key={field.id} {...field} onChange={update} />
                    ))}
                </div>
                {lastProbe.isFailed && <div class="text-sm text-error">{T("S286")}</div>}
                {/* a failed probe has its own text above */}
                {result && !lastProbe.isFailed && (
                    <div class="text-sm">
                        {T("CN103")}: {T(result.success ? "CN101" : "CN102")}
                    </div>
                )}
                <div class="flex items-center gap-3">
                    <span class={`flex items-center gap-1.5 text-sm ${isTouching ? "font-bold" : ""}`}>
                        <span
                            class={`shrink-0 size-3 rounded-full border border-base-content/30 ${isTouching ? "bg-info" : "bg-base-300"}`}
                        />
                        {T("CN37")}: {T(isTouching ? "S241" : "S242")}
                    </span>
                    <button
                        type="button"
                        id="probe_button"
                        class="btn grow gap-2"
                        title={T("CN100")}
                        // sent now it would wait for the job's end (#97)
                        disabled={locked || lastProbe.isRunning || hasError()}
                        onClick={(e) => press(e, probe)}>
                        <Underline size={"1rem" as any} />
                        {T("CN37")}
                    </button>
                </div>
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

export { ProbePanel, ProbePanelElement }

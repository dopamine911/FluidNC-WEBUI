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
import { OverridesIcon } from "../Icons"
import { useTargetContext } from "../../targets"
import { useTargetCommands } from "../../hooks"
import { T } from "../Translations"
import { buttonStateClass } from "../Helpers"
import { PanelCard } from "./Card"
import { press } from "./axisCommands"

type OverrideId = "feed" | "spindle" | "rapid"

const normalPercent = 100
const joinedButtonClass = "join-item btn flex-1 px-0 tabular-nums"

// FluidNC changes feed and spindle speed in steps, up to 200%
const steppedOverrides: { id: OverrideId; label: string; tip: string; command: string }[] = [
    { id: "feed", label: "CN9", tip: "CN68", command: "FO" },
    { id: "spindle", label: "CN64", tip: "CN67", command: "SSO" },
]
const stepsDown = ["-10", "-1"]
const stepsUp = ["+1", "+10"]
// rapids have three fixed values
const rapidPercents = [25, 50, normalPercent]

const lookOf = (percent: number | undefined): string => {
    if (percent == undefined) return ""
    return buttonStateClass[percent == normalPercent ? "rest" : "changed"]
}

const OverridesPanel: FunctionalComponent = () => {
    const { overrides } = useTargetContext() as unknown as { overrides: Partial<Record<OverrideId, string>> }
    const { targetCommands } = useTargetCommands()
    // undefined until the first report with overrides: FluidNC sends them only every few reports
    const percentOf = (id: OverrideId) => (overrides[id] == undefined ? undefined : Number(overrides[id]))
    const rapid = percentOf("rapid")

    return (
        <PanelCard id="OverridesPanel" icon={<OverridesIcon />} title={T("CN65")}>
            <div class="grid grid-cols-[auto_1fr] items-center gap-2 p-3">
                {steppedOverrides.map(({ id, label, tip, command }) => {
                    const percent = percentOf(id)
                    const stepButton = (step: string) => (
                        <button
                            key={step}
                            type="button"
                            class={joinedButtonClass}
                            title={T(tip)}
                            aria-label={`${T(tip)} ${step}%`}
                            onClick={(e) => press(e, () => targetCommands(`#${command}${step}#`))}>
                            {step}
                        </button>
                    )
                    return [
                        <span key={`${id}-label`} class="text-sm">
                            {T(label)}
                        </span>,
                        <div key={id} class="join">
                            {stepsDown.map(stepButton)}
                            <button
                                type="button"
                                class={`${joinedButtonClass} min-w-16 ${lookOf(percent)}`}
                                title={`${T("CN66")}: ${normalPercent}%`}
                                aria-label={`${T(tip)}: ${percent ?? "–"}%. ${T("CN66")}`}
                                onClick={(e) => press(e, () => targetCommands(`#${command}${normalPercent}#`))}>
                                {percent ?? "–"}%
                            </button>
                            {stepsUp.map(stepButton)}
                        </div>,
                    ]
                })}
                <span class="text-sm">{T("CN63")}</span>
                <div class="join">
                    {rapidPercents.map((percent) => (
                        <button
                            key={percent}
                            type="button"
                            class={`${joinedButtonClass} ${percent == rapid ? lookOf(percent) : ""}`}
                            title={T("CN69")}
                            aria-label={`${T("CN69")} ${percent}%`}
                            aria-current={percent == rapid}
                            onClick={(e) => press(e, () => targetCommands(`#RO${percent}#`))}>
                            {percent}%
                        </button>
                    ))}
                </div>
            </div>
        </PanelCard>
    )
}

const OverridesPanelElement = {
    id: "OverridesPanel",
    content: <OverridesPanel />,
    name: "CN65",
    icon: <OverridesIcon />,
    show: "showoverridespanel",
    onstart: "openoverridesonstart",
    settingid: "overrides",
}

export { OverridesPanel, OverridesPanelElement }

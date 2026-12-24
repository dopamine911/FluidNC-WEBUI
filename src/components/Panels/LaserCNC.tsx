/*
LaserCNC.js - ESP3D WebUI component file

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
import { LaserIcon, LaserTestIcon, PowerIcon } from "../Icons"
import { T } from "../Translations"
import { useUiContextFn } from "../../contexts"
import { useTargetContext } from "../../targets"
import { commandState, type Accessories } from "../../targets/CNC/FluidNC/liveState"
import { useTargetCommands } from "../../hooks"
import { buttonStateClass } from "../Helpers"
import { PanelCard } from "./Card"
import { NumberField, type FieldValue } from "./PanelField"
import { press, useMachineLocks } from "./axisCommands"
import { isFieldValid } from "./probing"

// kept while the card is closed, until the page reloads; before that the preferences apply
const laserPercentage: FieldValue = {}
const testDuration: FieldValue = {}
const maximumPower: FieldValue = {}

const LaserPanel: FunctionalComponent = () => {
    const { accessories } = useTargetContext() as unknown as { accessories?: Accessories }
    const { targetCommands } = useTargetCommands()
    const { locked, inJob, inAlarm } = useMachineLocks()
    const [, setUpdates] = useState(0)
    const update = (): void => setUpdates((count) => count + 1)

    laserPercentage.current ??= useUiContextFn.getValue("lasertestprecent")
    testDuration.current ??= useUiContextFn.getValue("lasertest")
    maximumPower.current ??= useUiContextFn.getValue("lasermax")

    const hasError = ![maximumPower, testDuration].every((value) => isFieldValid({ type: "number", min: 0, value }))

    const test = (): void => {
        const power = (Number(maximumPower.current) * Number(laserPercentage.current)) / 100
        targetCommands(["G1 F1", `M3 S${power}`, `G4 P${Number(testDuration.current) / 1000}`, "M5 S0"])
    }
    // M3 of a job may as well be a milling spindle
    const isLaserOn = !inJob && commandState("M3", accessories, []) == "on"

    return (
        <PanelCard id="laserPanel" icon={<LaserIcon />} title={T("CN35")} startsCollapsed>
            <div class="flex flex-col gap-3 p-3">
                {/* M5 is rejected then, and the laser stays as it was unless "off_on_alarm" is set */}
                {inAlarm && <p class="m-0 text-sm">{T("S381")}</p>}
                <div class="grid grid-cols-2 gap-x-3 gap-y-2">
                    <NumberField
                        id="maximum_power"
                        label="CN84"
                        value={maximumPower}
                        min={0}
                        variableName="#laser_max#"
                        onChange={update}
                    />
                    <NumberField
                        id="test_laser_duration"
                        label="CN85"
                        unit="S114"
                        value={testDuration}
                        min={0}
                        onChange={update}
                    />
                </div>
                <div>
                    <div class="flex justify-between gap-2 text-sm">
                        <label for="laser_power_slider">{T("CN89")}</label>
                        <strong class="tabular-nums">{laserPercentage.current}%</strong>
                    </div>
                    <input
                        id="laser_power_slider"
                        type="range"
                        class="range range-primary range-sm w-full"
                        min="0"
                        max="100"
                        value={laserPercentage.current}
                        onInput={(e) => {
                            laserPercentage.current = Number(e.currentTarget.value)
                            update()
                        }}
                    />
                </div>
                <div class="grid grid-cols-2 gap-2">
                    <button
                        type="button"
                        id="laser_test"
                        class={`btn gap-2 ${isLaserOn ? buttonStateClass.on : ""}`}
                        title={T("CN88")}
                        // sent now it would wait for the job's end (#97), or be rejected in Alarm (error:9)
                        disabled={locked || hasError}
                        onClick={(e) => press(e, test)}>
                        <LaserTestIcon size={"1rem" as any} />
                        {T("CN86")}
                    </button>
                    <button
                        type="button"
                        id="laser_off"
                        class="btn gap-2"
                        title={T("CN87")}
                        disabled={locked}
                        onClick={(e) => press(e, () => targetCommands("M5 S0"))}>
                        <PowerIcon size={"1rem" as any} />
                        {T("CN23")}
                    </button>
                </div>
            </div>
        </PanelCard>
    )
}

const LaserPanelElement = {
    id: "laserPanel",
    content: <LaserPanel />,
    name: "CN35",
    icon: <LaserIcon />,
    show: "showlaserpanel",
    onstart: "openlaseronstart",
    settingid: "laser",
}

export { LaserPanel, LaserPanelElement }

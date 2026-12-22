/*
 Boolean.tsx - ESP3D WebUI component file

 Copyright (c) 2021 Alexandre Aussourd. All rights reserved.
 Modified by Luc LEBOSSE 2021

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

import type { FunctionalComponent, TargetedEvent } from "preact"
import { useEffect } from "preact/hooks"
import { useUiContextFn, useSettingsContext } from "../../../contexts"
import { generateDependIds, checkDependencies } from "../../Helpers"
import type { DependencyCondition } from "../../../types/dependencies.types"

import { T } from "./../../Translations"
import type { Validation } from "./FormGroup"
import { controlState } from "./state"

/*
 * Local const
 *
 */
interface BooleanProps {
    id: string
    label?: string
    validation?: Validation
    value?: boolean
    type?: string
    help?: string
    depend?: DependencyCondition[]
    setValue?: any
    inline?: boolean
    [key: string]: any
}

const Boolean: FunctionalComponent<BooleanProps> = ({
    id,
    label,
    validation: _validation,
    value = false,
    type: _type,
    help,
    depend,
    setValue,
    inline,
    ...rest
}) => {
    const inputCheckboxProps = {
        name: id,
        id,
        checked: value,
        ...rest,
    }

    const onChange = (e: TargetedEvent<HTMLInputElement, Event>): void => {
        useUiContextFn.haptic()
        if (setValue) setValue(e.currentTarget.checked)
    }

    const { interfaceSettings, connectionSettings } = useSettingsContext()
    const dependIds = generateDependIds(depend, interfaceSettings.current.settings)

    useEffect(() => {
        let visible = checkDependencies(depend, interfaceSettings.current.settings, connectionSettings.current)
        // "" (not "block") when visible: daisyUI's toggle needs its own display
        if (document.getElementById(id)) document.getElementById(id)!.style.display = visible ? "" : "none"
        if (document.getElementById(`group-${id}`))
            document.getElementById(`group-${id}`)!.style.display = visible ? "block" : "none"
    }, [...dependIds])

    useEffect(() => {
        //to update state
        if (setValue) setValue(null, true)
    }, [value])
    return (
        <label
            class={`tw:inline-flex tw:items-center tw:gap-2 tw:py-1 tw:cursor-pointer tw:select-none ${help ? "tw:tooltip tw:tooltip-right" : ""}`}
            data-tip={T(help)}>
            <input
                type="checkbox"
                class={`tw:toggle tw:toggle-primary ${controlState}`}
                {...inputCheckboxProps}
                onChange={onChange}
            />
            <span class={inline ? "tw:text-base-content" : "tw:hidden"}>{label}</span>
        </label>
    )
}

export default Boolean

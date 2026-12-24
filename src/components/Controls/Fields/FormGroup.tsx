/*
 FormGroup.tsx - ESP3D WebUI component file

 Copyright (c) 2021 Alexandre Aussourd. All rights reserved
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

import type { FunctionalComponent, ComponentChildren } from "preact"
import { SettingsRow, shortControlClass, textControlClass } from "../../Settings"
import { T } from "../../Translations"
import { hintClass } from "./state"

interface Validation {
    valid?: boolean
    modified?: boolean
    success?: boolean
    message?: ComponentChildren
}

interface FormGroupProps {
    validation?: Validation | null
    children?: ComponentChildren
    label?: string
    help?: string
    id?: string
    type?: string
}

// has-modification, has-success, has-error are hooks: the controls and hints (state.ts) colour by them, and
// areas/index.tsx sets them by hand on extension fields
const stateClass = (validation: Validation | null): string => {
    if (!validation) return ""
    if (validation.valid == false) return "has-error"
    if (validation.valid == true && validation.modified) return "has-modification"
    if (validation.valid == true && validation.success) return "has-success"
    return ""
}

const controlClasses: Record<string, string> = {
    boolean: "",
    icon: "",
    label: "",
    number: shortControlClass,
    select: shortControlClass,
    pickup: shortControlClass,
    slider: shortControlClass,
}

// One setting: a row with its label, help and state on the left and the control on the right
const FormGroup: FunctionalComponent<FormGroupProps> = ({
    validation = null,
    children,
    label,
    help,
    id,
    type = "text",
}) => {
    const state = stateClass(validation)
    const rowId = id ? `group-${id}` : undefined
    // these have rows of their own; what is left is the message about all of them together
    if (type == "list" || type == "mask" || type == "xmask")
        return (
            <div id={rowId} class={state}>
                {validation?.valid == false && <div class={`${hintClass} px-4 pb-2`}>{validation.message}</div>}
            </div>
        )
    return (
        <SettingsRow
            id={rowId}
            controlId={id}
            label={label}
            help={T(help)}
            state={state}
            // a change is marked by the bold label and the control's colour; only what is wrong needs words
            hint={validation?.valid == false && validation.message}
            controlClass={controlClasses[type] ?? textControlClass}>
            {children}
        </SettingsRow>
    )
}

export default FormGroup
export type { Validation }

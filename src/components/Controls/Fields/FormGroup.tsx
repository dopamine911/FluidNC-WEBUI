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
import { hintClass } from "./state"

interface Validation {
    valid?: boolean
    modified?: boolean
    success?: boolean
    message?: ComponentChildren
}

interface FormGroupProps {
    className?: string
    inline?: boolean
    validation?: Validation | null
    children?: ComponentChildren
    label?: string
    id?: string
    forctrl?: string
    type?: string
}

const FormGroup: FunctionalComponent<FormGroupProps> = ({
    className,
    inline,
    validation = null,
    children,
    label,
    id,
    forctrl,
    type,
}) => {
    const getValidationClass = (validation: Validation | null): string => {
        // has-modification, has-success, has-error are hooks: the controls and hints (state.ts) colour
        // by them, and areas/index.tsx sets them by hand on extension fields
        if (validation !== null && validation.valid == true) {
            if (validation.modified) return `tw:mb-2 has-modification`
            if (validation.success) return `tw:mb-2 has-success`
        }
        if (validation != null && validation.valid == false) return `tw:mb-2 has-error`
        return "tw:mb-2"
    }
    return (
        <div
            class={`${className ? `${className} ` : ""}${getValidationClass(validation)}`}
            id={id ? `group-${id}` : ""}>
            {/* columns: spectre's .columns row (-8px gutters); a labelled inline field is its column (see Controls/Fields) */}
            <div class={inline ? "tw:flex tw:flex-wrap tw:-mx-2 tw:mt-2" : "tw:flex tw:flex-col"}>
                {!(type == "list" || type == "mask" || type == "xmask") && label && (
                    <label
                        class={
                            inline && type == "boolean"
                                ? "tw:hidden"
                                : `tw:block tw:py-1 tw:cursor-pointer tw:select-none ${
                                      forctrl ? "tw:text-primary" : "tw:text-base-content"
                                  } ${inline ? "tw:flex-none tw:w-auto tw:max-w-none tw:px-2 tw:self-center" : ""}`
                        }
                        htmlFor={forctrl ? forctrl : id}>
                        {label}
                    </label>
                )}

                {children}
                {validation && validation.message && (
                    <div className={`${hintClass} ${inline ? "tw:text-left" : "tw:text-center"}`}>
                        {validation.message}
                    </div>
                )}
            </div>
        </div>
    )
}

export default FormGroup
export type { Validation }

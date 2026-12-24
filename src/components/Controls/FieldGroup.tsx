/*
 FieldGroup.tsx - ESP3D WebUI component file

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
import { useSettingsContext } from "../../contexts"
import { checkDependencies } from "../Helpers"

interface FieldGroupProps {
    className?: string
    children: ComponentChildren
    label?: string
    id?: string
    depend?: any
}

const FieldGroup: FunctionalComponent<FieldGroupProps> = ({ className, children, label, id, depend }) => {
    const { interfaceSettings, connectionSettings } = useSettingsContext()
    const canshow = checkDependencies(depend, interfaceSettings.current.settings, connectionSettings.current)
    if (!canshow) {
        return null
    }
    return (
        <div role="group" aria-label={label} class={className} id={id}>
            {label && (
                <div class="px-4 pt-3 pb-1 border-t border-base-300 text-sm font-semibold text-primary">{label}</div>
            )}
            {children}
        </div>
    )
}

export default FieldGroup

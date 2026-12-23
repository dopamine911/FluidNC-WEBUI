/*
formatHelper.ts - ESP3D WebUI helper file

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

import type {
    RawSettingItem,
    SelectOption,
    SettingFieldProps,
    FeaturesStructure,
    FieldTypeName,
} from "../../types/settings.types"

// Re-export types for backwards compatibility
export type { RawSettingItem, SelectOption, SettingFieldProps, FeaturesStructure }

const getFieldTypeName = ({
    value: _value,
    type,
    options,
}: {
    value: string
    type: string
    options?: Array<{ [key: string]: string }> | SelectOption[]
}): FieldTypeName => {
    if (options !== undefined && !(type === "M" || type === "X")) return "select" //boolean
    if (type === "B") return "number" //byte is input number
    if (type === "I") return "number" //integer is input number
    if (type === "F") return "number" //float is input number
    if (type === "S") return "text" //input text
    if (type === "M") return "mask" //bit mask
    if (type === "X") return "xmask" //exclusive bit mask = first bit enable/disable others bits edition
    return "text" //default
}

// Each raw option is a one-entry object, label → value: [{ "Off": "0" }, { "On": "1" }]
const generateFormattedSelectOptionList = (rawOpt: Array<{ [key: string]: string }>): SelectOption[] =>
    rawOpt.flatMap((opt) => {
        const [first] = Object.entries(opt)
        return first ? [{ label: first[0], value: first[1] }] : []
    })

const formatSettingItem = (settingItem: RawSettingItem): SettingFieldProps => {
    const { P, T, V, H, O: options, M, S, MS, R, U, E } = settingItem
    let settingFieldProps: SettingFieldProps = {
        id: P,
        initial: V,
        label: H,
        type: T,
        value: V,
        cast: T,
        append: U,
        prec: E,
    }
    if (Array.isArray(options) && options !== undefined)
        settingFieldProps.options = generateFormattedSelectOptionList(options)
    if (R !== undefined) settingFieldProps.needRestart = R
    if (S !== undefined) settingFieldProps.max = parseInt(S)
    if (M !== undefined) {
        settingFieldProps.min = parseInt(M)
        if (MS !== undefined) {
            settingFieldProps.minSecondary = parseInt(MS)
            if (parseInt(MS) < parseInt(M)) {
                //be sure Min is small than Min Secondary
                settingFieldProps.min = parseInt(MS)
                settingFieldProps.minSecondary = parseInt(M)
            }
        }
    }
    if (T === "A") settingFieldProps.format = "ip"
    settingFieldProps.type = getFieldTypeName(settingFieldProps)
    return settingFieldProps
}

// Groups the settings by their "F" field, "Section/Subsection", keeping the controller's order
// (number-like names such as "1" are sorted first, as before: the result is a plain object)
const formatStructure = (settings: RawSettingItem[]): FeaturesStructure => {
    const sections = new Map<string, Map<string, SettingFieldProps[]>>()
    for (const setting of settings) {
        // split always returns item 0; an "F" without "/" is a section with one subsection of the same name
        const [section = "", subSection = section] = setting.F.split("/")
        let subSections = sections.get(section)
        if (!subSections) sections.set(section, (subSections = new Map()))
        let fields = subSections.get(subSection)
        if (!fields) subSections.set(subSection, (fields = []))
        fields.push(formatSettingItem(setting))
    }
    return Object.fromEntries([...sections].map(([section, subSections]) => [section, Object.fromEntries(subSections)]))
}

export { formatStructure }

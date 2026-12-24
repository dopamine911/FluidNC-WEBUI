/*
 ItemsList.tsx - ESP3D WebUI component file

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

import type { ComponentChildren, FunctionalComponent, TargetedMouseEvent } from "preact"
import { useState, useEffect } from "preact/hooks"
import { T } from "../../Translations"
import { iconsFeather } from "../../Images"
import { iconsTarget } from "../../../targets"
import { generateUID, generateDependIds, checkDependencies } from "../../Helpers"
import { Field } from "../../Controls"
import { formatItem } from "../../../tabs/interface/importHelper"
import { useUiContextFn, useSettingsContext } from "../../../contexts"
import { AddIcon, ClosedItemIcon, DeleteIcon, DownIcon, OpenItemIcon, UpIcon } from "../../Icons"
import defaultPanel from "./def_panel.json"
import defaultMacro from "./def_macro.json"
import defaultPolling from "./def_polling.json"

const iconSize = "1rem" as any

interface FieldItem {
    id: string
    type?: string
    label?: string
    initial: any
    value: any
    options?: any[]
    name?: string
    haserror?: boolean
    hasmodified?: boolean
    [key: string]: any
}

interface ItemData {
    id: string
    value: FieldItem[]
    editionMode?: boolean
    newItem?: boolean
    [key: string]: any
}

type ValidationError = string | null | true // true or null means valid, string is the error message
type ValidationFunction = (item: FieldItem) => ValidationError | Promise<ValidationError>

interface ItemControlProps {
    itemData: ItemData
    index: number
    completeList: ItemData[]
    idList: string
    depend?: any
    setValue: (value: ItemData[] | null, update?: boolean) => void
    validationfn: ValidationFunction
    fixed?: boolean
    nodelete?: boolean
    editable?: boolean
    sorted?: boolean
}

interface ItemsListProps {
    id: string
    label?: string
    validationfn: ValidationFunction
    validation?: any
    value: ItemData[]
    type?: string
    setValue: (value: ItemData[] | null, update?: boolean) => void
    inline?: boolean
    fixed?: boolean
    sorted?: boolean
    depend?: any
    nodelete?: boolean
    editable?: boolean
    [key: string]: any
}

/*
 * Local const
 *
 */
interface ItemFieldProps {
    item: FieldItem
    itemDataId: string
    idList: string
    completeList: ItemData[]
    setValue: ItemControlProps["setValue"]
    validationfn: ValidationFunction
}

const ItemField: FunctionalComponent<ItemFieldProps> = ({
    item,
    itemDataId,
    idList,
    completeList,
    setValue,
    validationfn,
}) => {
    const { id: _id, type, label, initial: _initial, options, ...rest } = item
    const [validation, setvalidation] = useState(validationfn(item))
    //Do translation if necessary
    const Options = options
        ? [...options].reduce((acc: any[], curr: any) => {
              acc.push({
                  label: T(curr.label),
                  value: curr.value,
                  depend: curr.depend,
              })
              return acc
          }, [])
        : null
    return (
        <Field
            id={item.id}
            label={idList == "keymap" ? T(itemDataId) : T(label)}
            type={type}
            options={Options}
            inline={type == "boolean" || type == "icon" ? true : false}
            {...rest}
            setValue={(val: any, update?: boolean) => {
                if (!update) item.value = val
                setvalidation(validationfn(item))
                setValue(completeList, update)
            }}
            validation={validation}
        />
    )
}

const ItemControl: FunctionalComponent<ItemControlProps> = ({
    itemData,
    index,
    completeList,
    idList,
    depend: _depend,
    setValue,
    validationfn,
    fixed,
    nodelete,
    editable,
    sorted,
}) => {
    const iconsList: Record<string, any> = { ...iconsTarget, ...iconsFeather }
    const { id, value, editionMode } = itemData
    const indexIcon = value.findIndex((element) => element.id == `${id}-icon`)
    const indexName = value.findIndex((element) => element.id == `${id}-name`)
    const icon = value[indexIcon != -1 ? indexIcon : 0]?.value ?? null
    const name = value[indexName != -1 ? indexName : 0]?.value ?? null
    const controlIcon = iconsList[icon] ? iconsList[icon] : ""

    const onEdit = (state: boolean) => {
        const item = completeList[index]
        if (!item) return
        item.editionMode = state
        setValue([...completeList])
    }
    const downItem = (e: TargetedMouseEvent<HTMLButtonElement>) => {
        e.currentTarget.blur()
        useUiContextFn.haptic()
        const item = completeList[index]
        if (!item) return
        completeList.splice(index, 1)
        completeList.splice(index + 1, 0, item)
        setValue(completeList)
    }
    const upItem = (e: TargetedMouseEvent<HTMLButtonElement>) => {
        e.currentTarget.blur()
        useUiContextFn.haptic()
        const item = completeList[index]
        if (!item) return
        completeList.splice(index, 1)
        completeList.splice(index - 1, 0, item)
        setValue(completeList)
    }
    const removeItem = (e: TargetedMouseEvent<HTMLButtonElement>) => {
        useUiContextFn.haptic()
        e.currentTarget.blur()
        completeList.splice(index, 1)
        setValue(completeList)
    }
    useEffect(() => {
        //to update state when import- but why ?
        if (setValue) setValue(null, true)
    }, [completeList])

    const stringified = JSON.stringify(itemData)
    // Not FormGroup's has-error and has-modification: everything inside an element with them is marked, and here that
    // would be every field of the item
    let nameClass = "font-normal"
    if (stringified.includes('"haserror":true')) nameClass = "font-semibold text-error"
    else if (stringified.includes('"hasmodified":true') || itemData.newItem) nameClass = "font-semibold"

    const keyEntry = value.find((e) => e.name == "key")
    const isMovable = sorted && completeList.length > 1
    const canDelete = !(fixed || nodelete)

    const iconButton = (label: string, icon: ComponentChildren, onClick: typeof upItem, disabled = false) => (
        <button
            type="button"
            class="btn btn-ghost btn-sm btn-square mobile:size-11"
            title={T(label)}
            aria-label={`${T(label)} ${T(name)}`}
            disabled={disabled}
            onClick={onClick}>
            {icon}
        </button>
    )

    return (
        <div class="border-t border-base-300">
            <div class="flex items-center gap-1 min-h-12 px-3">
                {isMovable && iconButton("S38", <UpIcon size={iconSize} />, upItem, index == 0)}
                {isMovable &&
                    iconButton("S39", <DownIcon size={iconSize} />, downItem, index == completeList.length - 1)}
                {fixed && !editable ? (
                    <span class="flex-1 px-1">{T(name)}</span>
                ) : (
                    <button
                        type="button"
                        class={`btn btn-ghost flex-1 min-w-0 justify-start gap-2 px-1 ${nameClass}`}
                        title={T(editionMode ? "S95" : "S94")}
                        aria-expanded={Boolean(editionMode)}
                        onClick={(e: TargetedMouseEvent<HTMLButtonElement>) => {
                            useUiContextFn.haptic()
                            e.currentTarget.blur()
                            onEdit(!editionMode)
                        }}>
                        {editionMode ? <OpenItemIcon size={iconSize} /> : <ClosedItemIcon size={iconSize} />}
                        {controlIcon}
                        <span class="truncate">{T(name)}</span>
                        {keyEntry && keyEntry.value.length > 0 && (
                            <kbd class="kbd kbd-sm ms-auto shrink-0">{keyEntry.value}</kbd>
                        )}
                    </button>
                )}
                {canDelete && iconButton("S37", <DeleteIcon size={iconSize} />, removeItem)}
            </div>
            {editionMode && (
                <div class="ms-4 border-s-2 border-base-300">
                    {value.map((item) => {
                        if (idList == "keymap" && item.name == "name") return null
                        return (
                            <ItemField
                                key={item.id}
                                item={item}
                                itemDataId={itemData.id}
                                idList={idList}
                                completeList={completeList}
                                setValue={setValue}
                                validationfn={validationfn}
                            />
                        )
                    })}
                </div>
            )}
        </div>
    )
}

const ItemsList: FunctionalComponent<ItemsListProps> = ({
    id,
    label,
    validationfn,
    validation: _validation,
    value,
    type: _type,
    setValue,
    inline: _inline,
    fixed,
    sorted,
    depend,
    nodelete,
    editable,
}) => {
    const { interfaceSettings, connectionSettings } = useSettingsContext()
    const dependIds = generateDependIds(depend, interfaceSettings.current.settings)
    const addItem = (e: TargetedMouseEvent<HTMLButtonElement>) => {
        useUiContextFn.haptic()
        e.currentTarget.blur()
        const newItem: any = JSON.parse(
            JSON.stringify(id == "macros" ? defaultMacro : id == "pollingcmds" ? defaultPolling : defaultPanel)
        )
        newItem.id = generateUID()
        newItem.name += ` ${newItem.id}`
        const formatedNewItem = formatItem(newItem, -1, id)
        formatedNewItem.editionMode = true
        formatedNewItem.newItem = true
        value.unshift(formatedNewItem)
        setValue(value)
    }

    useEffect(() => {
        //to update state when import- but why ?
        if (setValue) setValue(null, true)
    }, [value])

    useEffect(() => {
        let visible = checkDependencies(depend, interfaceSettings.current.settings, connectionSettings.current)
        if (document.getElementById(id)) document.getElementById(id)!.style.display = visible ? "block" : "none"
        if (document.getElementById(`group-${id}`))
            document.getElementById(`group-${id}`)!.style.display = visible ? "" : "none"
    }, [...dependIds])

    const addLabel = T(id == "macros" ? "S128" : id == "pollingcmds" ? "S207" : "S156")
    return (
        <div id={id} role="group" aria-label={label ? T(label) : addLabel}>
            {fixed ? (
                <div class="px-4 pt-3 pb-1 border-t border-base-300 text-sm font-semibold text-primary">{T(label)}</div>
            ) : (
                <div class="px-4 py-2 border-t border-base-300">
                    <button type="button" class="btn gap-2" onClick={addItem}>
                        <AddIcon size={iconSize} />
                        {addLabel}
                    </button>
                </div>
            )}
            {value &&
                value.map((element, index, completeList) => (
                    <ItemControl
                        key={element.id}
                        itemData={element}
                        index={index}
                        completeList={completeList}
                        idList={id}
                        validationfn={validationfn}
                        setValue={setValue}
                        fixed={fixed}
                        sorted={sorted}
                        nodelete={nodelete}
                        editable={editable}
                    />
                ))}
        </div>
    )
}

export default ItemsList

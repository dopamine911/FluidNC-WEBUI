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

import type { FunctionalComponent, TargetedMouseEvent } from "preact"
import { Fragment } from "preact"
import { useState, useEffect } from "preact/hooks"
import { ButtonImg } from "../../Controls"
import { T } from "../../Translations"
import { iconsFeather } from "../../Images"
import { iconsTarget } from "../../../targets"
import { generateUID, generateDependIds, checkDependencies } from "../../Helpers"
import { Field } from "../../Controls"
import { formatItem } from "../../../tabs/interface/importHelper"
import { useUiContextFn, useSettingsContext } from "../../../contexts"
import { Plus, ArrowUp, ArrowDown, Trash2, Minimize2 } from "preact-feather"
import defaultPanel from "./def_panel.json"
import defaultMacro from "./def_macro.json"
import defaultPolling from "./def_polling.json"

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

    let colorStyle: string | undefined
    if (JSON.stringify(value).includes('"hasmodified":true') || JSON.stringify(itemData).includes('"newitem":true'))
        colorStyle = "box-shadow: 0 0 0 .2rem rgba(255, 183, 0, .4);margin-right:0.5rem!important"

    if (JSON.stringify(value).includes('"haserror":true'))
        colorStyle = "box-shadow: 0 0 0 .2rem rgba(255, 0, 0, .4);margin-right:0.5rem!important"

    const keyEntry = value.find((e) => e.name == "key")
    const labelBtn = keyEntry ? T(name) + (keyEntry.value.length != 0 ? ` [${keyEntry.value}]` : "") : T(name)

    return (
        <Fragment>
            {!editionMode && (
                <div class="tw:flex tw:flex-row tw:w-full tw:justify-between tw:items-center">
                    {((index > 0 && completeList.length > 1) || (index == 0 && completeList.length > 1)) && sorted && (
                        <div class="tw:grow">
                            {index > 0 && completeList.length > 1 && (
                                <ButtonImg m1 tooltip data-tip={T("S38")} icon={<ArrowUp />} onClick={upItem} />
                            )}
                            {completeList.length != 1 && index < completeList.length - 1 && (
                                <ButtonImg m1 tooltip data-tip={T("S39")} icon={<ArrowDown />} onClick={downItem} />
                            )}
                        </div>
                    )}

                    <div class="tw:flex tw:justify-center">
                        {(!fixed || editable) && (
                            <ButtonImg
                                m2
                                tooltip
                                data-tip={T("S94")}
                                style={colorStyle}
                                label={labelBtn}
                                icon={controlIcon}
                                width="100px"
                                onClick={(e: TargetedMouseEvent<HTMLButtonElement>) => {
                                    useUiContextFn.haptic()
                                    e.currentTarget.blur()
                                    onEdit(true)
                                }}
                            />
                        )}
                        {fixed && !editable && <label class="tw:m-1">{T(name)}</label>}
                    </div>

                    {!(fixed || nodelete) && (
                        <ButtonImg m2 tooltip data-tip={T("S37")} icon={<Trash2 />} onClick={removeItem} />
                    )}
                </div>
            )}
            {editionMode && (
                <div class="tw:flex tw:flex-col tw:w-full tw:mb-2 tw:border tw:border-base-300 tw:rounded">
                    <div>
                        <ButtonImg
                            sm
                            tooltip
                            data-tip={T("S95")}
                            icon={<Minimize2 />}
                            onClick={(e: TargetedMouseEvent<HTMLButtonElement>) => {
                                useUiContextFn.haptic()
                                e.currentTarget.blur()
                                onEdit(false)
                            }}
                            class="tw:float-right"
                        />
                        <div>
                            {index > 0 && completeList.length > 1 && sorted && (
                                <ButtonImg m1 tooltip data-tip={T("S38")} icon={<ArrowUp />} onClick={upItem} />
                            )}
                            {completeList.length != 1 && sorted && index < completeList.length - 1 && (
                                <ButtonImg m1 tooltip data-tip={T("S39")} icon={<ArrowDown />} onClick={downItem} />
                            )}

                            {!nodelete && (
                                <ButtonImg m2 tooltip data-tip={T("S37")} icon={<Trash2 />} onClick={removeItem} />
                            )}
                        </div>
                    </div>
                    <div class="tw:m-1">
                        {value &&
                            value.map((item) => {
                                if (idList == "keymap" && item.name == "name") {
                                    return
                                }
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
                </div>
            )}
        </Fragment>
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
    console.log(id)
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
            document.getElementById(`group-${id}`)!.style.display = visible ? "block" : "none"
    }, [...dependIds])

    return (
        <fieldset
            id={id}
            class="tw:border-t tw:border-b tw:border-base-300 tw:[&_legend]:-ml-2.5 tw:text-primary tw:text-base">
            <legend>
                {!fixed && (
                    <ButtonImg
                        m2
                        label={id == "macros" ? T("S128") : id == "pollingcmds" ? T("S207") : T("S156")}
                        tooltip
                        data-tip={id == "macros" ? T("S128") : id == "pollingcmds" ? T("S207") : T("S156")}
                        icon={<Plus />}
                        onClick={addItem}
                    />
                )}
                {fixed && <label class="tw:m-2">{T(label)}</label>}
            </legend>
            <div class="tw:m-1" />
            <div class="tw:flex tw:flex-col tw:w-full tw:-mt-5 tw:pb-2.5">
                {value &&
                    value.map((element, index, completeList) => {
                        return (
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
                        )
                    })}
            </div>
        </fieldset>
    )
}

export default ItemsList

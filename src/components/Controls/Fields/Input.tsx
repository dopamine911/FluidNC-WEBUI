/*
 Input.tsx - ESP3D WebUI component file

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

import type { FunctionalComponent, TargetedMouseEvent, TargetedKeyboardEvent, TargetedEvent, JSX } from "preact"
import { useRef, useState, useEffect } from "preact/hooks"
import { ClearIcon, ExpandIcon, HideIcon, QuestionIcon, SearchIcon, ShowIcon } from "../../Icons"
import { ButtonImg } from "../../Controls"
import { ScanApList } from "../ScanAp"
import { T } from "./../../Translations"
import { showModal } from "../../Modal"
import { useUiContextFn, useSettingsContext, useModalsContext } from "../../../contexts"
import { generateDependIds, checkDependencies, columnClass } from "../../Helpers"
import type { DependencyCondition } from "../../../types/dependencies.types"
import { controlState } from "./state"

interface RevealProps {
    applyTo: { current: HTMLInputElement | null }
}

interface ClearTextProps {
    setValue?: (value: string) => void
}

interface DropListOption {
    value: string
    display: string
}

type ValueChangeCallback = (value: string | number | null, shouldValidate?: boolean) => void

interface InputProps {
    label?: string
    type?: string
    id?: string
    value?: string | number
    width?: string
    setValue?: ValueChangeCallback
    options?: DropListOption[]
    extra?: string
    inline?: boolean
    append?: string
    depend?: DependencyCondition[]
    help?: string
    button?: JSX.Element
    disabled?: boolean
    prec?: string | number
    shortkey?: boolean
    step?: string | number
    [key: string]: any
}

// daisyUI input as a wrapper (#31): the <label class="input"> draws the box, the inner <input> and any
// icon or unit sit inside it
const inputClass = `input w-full ${controlState}`
// a labelled input in a columns row: its own daisyUI padding stays (the gutter is not added, as before)
const inputColumn = "flex-1 max-w-full max-xs:basis-full max-xs:w-full"
const iconClass = "cursor-pointer text-base-content/40 hover:text-primary"

const Reveal: FunctionalComponent<RevealProps> = ({ applyTo }) => {
    const [reveal, setReveal] = useState(false)
    const clickReveal = () => {
        useUiContextFn.haptic()
        setReveal(!reveal)
        //note: reveal is not yet updated so need to upside down compare to use effect
        if (applyTo.current) {
            applyTo.current.type = reveal ? "password" : "text"
        }
    }
    useEffect(() => {
        //for consistency in case of redraw
        if (applyTo.current) {
            applyTo.current.type = reveal ? "text" : "password"
        }
    }, [])
    return (
        <div class={iconClass} onClick={clickReveal}>
            {reveal ? (
                <HideIcon style={{ width: "1rem", height: "1rem" }} />
            ) : (
                <ShowIcon style={{ width: "1rem", height: "1rem" }} />
            )}
        </div>
    )
}

const ClearText: FunctionalComponent<ClearTextProps> = ({ setValue }) => {
    const clickClear = () => {
        useUiContextFn.haptic()
        if (setValue) setValue("")
    }
    useEffect(() => {}, [])
    return (
        <div class={iconClass} onClick={clickClear}>
            <ClearIcon style={{ width: "1rem", height: "1rem" }} />
        </div>
    )
}

const Input: FunctionalComponent<InputProps> = ({
    label: _label = "",
    type = "text",
    id = "",
    value = "",
    width,
    setValue,
    options = [],
    extra,
    inline,
    append,
    depend,
    help,
    button,
    disabled,
    prec,
    shortkey,
    ...rest
}) => {
    const { interfaceSettings, connectionSettings } = useSettingsContext()
    const dependIds = generateDependIds(depend, interfaceSettings.current.settings)
    const { step } = rest
    const inputref = useRef<HTMLInputElement>(null)
    const appendtooltip = prec ? "tooltip tooltip-left" : ""
    const appendtooltipdata = prec ? T("S208").replace("$", prec.toString()) : ""

    const onKeyPress = (e: TargetedKeyboardEvent<HTMLInputElement>) => {
        if (!shortkey) return
        e.preventDefault()
        let v = ""
        let k = ""
        if (!(e.key == "Control" || e.key == "Alt" || e.key == "Shift" || e.key == "Meta")) k = e.key.toUpperCase()

        if (e.ctrlKey) v += "Control+"
        if (e.altKey) v += "Alt+"
        if (e.shiftKey) v += "Shift+"
        if (e.metaKey) v += "Meta+"
        e.currentTarget.value = v + k
        if (setValue) {
            setValue(e.currentTarget.value)
        }
    }
    const onInput = (e: TargetedEvent<HTMLInputElement, Event>) => {
        if (shortkey) return
        if (setValue) {
            setValue(e.currentTarget.value)
        }
    }
    const { modals } = useModalsContext()
    const props = {
        // also "number" and "password": Preact's types accept only one literal, and none of the attributes below
        // depend on which
        type: type as "text",
        id,
        name: id,
        value,
        step: step ? step : "any",
    }
    let ScanNetworks: (() => void) | null = null
    const refreshList = () => {
        if (ScanNetworks) ScanNetworks()
    }

    useEffect(() => {
        let visible = checkDependencies(depend, interfaceSettings.current.settings, connectionSettings.current)
        // "" (not "block") when visible: keeps the control's own display
        if (document.getElementById(id)) document.getElementById(id)!.style.display = visible ? "" : "none"
        if (document.getElementById(`group-${id}`))
            document.getElementById(`group-${id}`)!.style.display = visible ? "block" : "none"
    }, [...dependIds])
    useEffect(() => {
        //to update state when import- but why ?
        if (setValue) setValue(null, true)
    }, [value])
    if (shortkey) {
        return (
            <label class={`${inputClass} ${inline ? inputColumn : ""}`} {...rest}>
                <input
                    spellcheck={false}
                    autocorrect="off"
                    autocomplete="off"
                    ref={inputref}
                    {...props}
                    placeholder=""
                    {...rest}
                    onInput={onInput}
                    onKeyDown={onKeyPress}
                />
                <ClearText setValue={setValue} />
            </label>
        )
    }
    if (type === "password")
        return (
            <label class={`${inputClass} ${inline ? inputColumn : ""}`} {...rest}>
                <input
                    spellcheck={false}
                    autocorrect="off"
                    autocomplete="off"
                    ref={inputref}
                    {...props}
                    placeholder=""
                    {...rest}
                    onInput={onInput}
                />
                <Reveal applyTo={inputref} />
            </label>
        )
    if (extra == "dropList") {
        return (
            <div class={`join w-full ${inline ? columnClass : ""} `}>
                <label class={`${inputClass} join-item`} style={width ? `width:${width}` : ""}>
                    <input
                        spellcheck={false}
                        autocorrect="off"
                        autocomplete="off"
                        lang="en-US"
                        ref={inputref}
                        {...props}
                        placeholder=""
                        {...rest}
                        id={id}
                        onInput={onInput}
                    />
                    {append && (
                        <span class={`label ${appendtooltip}`} data-tip={appendtooltipdata}>
                            {T(append)}
                        </span>
                    )}
                </label>
                {options.length > 0 && (
                    <ButtonImg
                        group
                        icon={<ExpandIcon />}
                        data-tip={T(help)}
                        onClick={(e: TargetedMouseEvent<HTMLButtonElement>) => {
                            useUiContextFn.haptic()
                            e.currentTarget.blur()
                            const modalId = `list${id}`
                            showModal({
                                modals,
                                title: T("S198"),
                                button2: { text: T("S24") },
                                icon: <QuestionIcon />,
                                id: modalId,
                                content: (
                                    <ul class="list-none">
                                        {options.map((option) => {
                                            return (
                                                <li
                                                    key={option.display}
                                                    class="cursor-pointer text-center rounded-[10px] hover:bg-base-200"
                                                    onClick={(_e: TargetedMouseEvent<HTMLLIElement>) => {
                                                        useUiContextFn.haptic()
                                                        setValue && setValue(option.value)
                                                        modals.removeModal(modals.getModalIndex(modalId))
                                                    }}>
                                                    {option.display}
                                                </li>
                                            )
                                        })}
                                    </ul>
                                ),
                            })
                        }}
                    />
                )}
            </div>
        )
    }
    if (extra == "scan") {
        return (
            <div class={`join w-full ${inline ? columnClass : ""} `}>
                <input
                    spellcheck={false}
                    autocorrect="off"
                    autocomplete="off"
                    ref={inputref}
                    class={`${inputClass} join-item`}
                    {...props}
                    placeholder=""
                    {...rest}
                    id="ssid_sta"
                    onInput={onInput}
                />
                <ButtonImg
                    group
                    ltooltip
                    data-tip={T("S40")}
                    icon={<SearchIcon />}
                    onClick={(e: TargetedMouseEvent<HTMLButtonElement>) => {
                        useUiContextFn.haptic()
                        e.currentTarget.blur()
                        const modalId = "scan"
                        showModal({
                            modals,
                            title: T("S45"),
                            button2: { text: T("S24") },
                            button1: {
                                cb: refreshList,
                                text: T("S50"),
                                noclose: true,
                            },
                            icon: <SearchIcon />,
                            id: modalId,
                            content: (
                                <ScanApList
                                    id={modalId}
                                    setValue={(value: string) => setValue && setValue(value)}
                                    refreshfn={(scannetwork: () => void) => (ScanNetworks = scannetwork)}
                                />
                            ),
                        })
                    }}
                />
            </div>
        )
    }
    return (
        <div class={`join w-full ${inline ? columnClass : ""} ${help ? "tooltip" : ""}`} data-tip={T(help)}>
            <label class={`${inputClass} join-item`}>
                <input
                    disabled={disabled}
                    spellcheck={false}
                    autocorrect="off"
                    autocomplete="off"
                    {...props}
                    {...rest}
                    onInput={onInput}
                />
                {append && (
                    <span class={`label ${appendtooltip}`} data-tip={appendtooltipdata}>
                        {T(append)}
                    </span>
                )}
            </label>
            {button}
        </div>
    )
}

export default Input

/*
 index.tsx - ESP3D WebUI navigation tab file

 Copyright (c) 2020 Luc Lebosse. All rights reserved.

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
import type { ComponentType, FunctionalComponent, JSX } from "preact"
import { Fragment } from "preact"
import { useEffect, useState, useRef } from "preact/hooks"
import {
    useSettingsContext,
    useSettingsContextFn,
    useToastsContext,
    useUiContext,
    useUiContextFn,
} from "../../contexts"
import { Loading } from "../../components/Controls"
import { useSavePreferences, useSettings } from "../../hooks"
import {
    applyTheme,
    checkDependencies,
    chooseTheme,
    themeOverride,
    knownTheme,
    clearThemeOverride,
} from "../../components/Helpers"
import { useAskFirst } from "../../components/Settings/useAskFirst"
import { isSameCombination } from "../../components/Shortcuts/keyPress"
import { T } from "../../components/Translations"
import { SettingsBar, SettingsButton, SettingsCard, SettingsLayout, iconSize } from "../../components/Settings"
import {
    ChangedIcon,
    ExportIcon,
    ExtraContentIcon,
    FilesIcon,
    ImportIcon,
    JogIcon,
    KeyboardIcon,
    LaserIcon,
    MacrosIcon,
    OverridesIcon,
    ProbeIcon,
    RefreshIcon,
    SettingsIcon,
    SpindleIcon,
    StatusIcon,
    TerminalIcon,
} from "../../components/Icons"
import { Field, FieldGroup } from "../../components/Controls"
import type { InterfaceSettingsData } from "./exportHelper"
import { exportPreferences, exportPreferencesSection } from "./exportHelper"
import type { ImportPreferencesResult } from "./importHelper"
import { importPreferencesSection, formatPreferences } from "./importHelper"
import { countChanges, sectionElementId, sectionTitle, shownSections } from "./sections"

const sectionIcons: Record<string, ComponentType<any>> = {
    general: SettingsIcon,
    keyboard: KeyboardIcon,
    polling: RefreshIcon,
    status: StatusIcon,
    terminal: TerminalIcon,
    files: FilesIcon,
    jog: JogIcon,
    probe: ProbeIcon,
    spindle: SpindleIcon,
    laser: LaserIcon,
    overrides: OverridesIcon,
    macros: MacrosIcon,
    extracontents: ExtraContentIcon,
}

// Option for select fields
interface SelectOption {
    label: string
    value: string
    depend?: any[]
}

// Field data interface
interface FieldData {
    id: string
    type: string
    value: any
    initial: any
    label?: string
    depend?: any[]
    shortkey?: boolean
    step?: number
    min?: number | string
    max?: number | string
    minSecondary?: number
    minsecondary?: number
    options?: SelectOption[]
    name?: string
    regexpattern?: string
    nb?: number
    haserror?: boolean
    hasmodified?: boolean
    newItem?: boolean
    hide?: boolean
}

// Validation result interface
interface ValidationResult {
    message: JSX.Element | string | null
    valid: boolean
    modified: boolean
}

const generateValidationGlobal = (
    fieldData: FieldData,
    isFlashFS?: boolean,
    isSDFS?: boolean,
    connectionSettings?: any,
    interfaceSettings?: any,
    setShowSave?: (value: boolean) => void,
    checkSaveStatus?: () => boolean
): ValidationResult => {
    const validation: ValidationResult = {
        message: <ChangedIcon style={{ width: "1rem", height: "1rem" }} />,
        valid: true,
        modified: true,
    }

    if (fieldData.shortkey && interfaceSettings) {
        if (fieldData.value.length > 0) {
            if (fieldData.value.endsWith("+")) {
                validation.message = T("S214")
                validation.valid = false
                console.log("Error")
            }
            //look if used
            const keysRefs = [
                {
                    ref: interfaceSettings.current.settings.jog,
                    entry: "keymap",
                },
                {
                    ref: interfaceSettings.current.settings.macros,
                    entry: "macros",
                },
            ]
            keysRefs.forEach((list) => {
                let keysmap = list.ref.find((element: any) => {
                    if (element.id == list.entry) return true
                    return false
                })
                if (keysmap) {
                    let counter = 0
                    keysmap.value.forEach((element: any) => {
                        element.value.forEach((sub: any) => {
                            // a new key is stored in capitals, the default ones are not ("ArrowLeft")
                            const isSameKey = isSameCombination(sub.value ?? "", fieldData.value)
                            if (sub.name == "key" && isSameKey && sub.id != fieldData.id) {
                                counter++
                            }
                        })
                    })
                    if (counter != 0) {
                        validation.message = T("S213")
                        validation.valid = false
                        console.log("Error")
                    }
                }
            })
        }
    } else {
        if (typeof fieldData.step !== "undefined") {
            //hack to avoid float precision issue
            const mult = (1 / fieldData.step).toFixed(0) > "0" ? parseFloat((1 / fieldData.step).toFixed(0)) : 1
            const valueMult = Math.round(fieldData.value * mult)
            const stepMult = Math.round(fieldData.step * mult)

            if (valueMult % stepMult != 0) {
                validation.message = <ChangedIcon style={{ width: "1rem", height: "1rem" }} color="red" />
                validation.valid = false
                console.log("Error")
            }
        }
        if (fieldData.type == "list") {
            const stringified = JSON.stringify(fieldData.value)
            //check new item or modified item
            if (stringified.includes('"newItem":true') || fieldData.nb != fieldData.value.length)
                fieldData.hasmodified = true
            else fieldData.hasmodified = stringified.includes('"hasmodified":true')
            //check order change
            fieldData.value.forEach((element: any, index: number) => {
                if (element.index != index) fieldData.hasmodified = true
            })
            validation.valid = !stringified.includes('"haserror":true')
        }
        if (fieldData.type === "text") {
            if (fieldData.regexpattern) {
                const regex = new RegExp(fieldData.regexpattern)
                if (!regex.test(fieldData.value)) {
                    validation.valid = false
                    console.log("Error")
                }
            }

            // Text length validation
            if (fieldData.min !== undefined) {
                const minValue = typeof fieldData.min === "number" ? fieldData.min : parseInt(fieldData.min || "0")
                if (fieldData.value.trim().length < minValue) {
                    validation.valid = false
                    console.log("Error")
                } else if (fieldData.minSecondary != undefined) {
                    if (
                        fieldData.value.trim().length < fieldData.minSecondary &&
                        fieldData.value.trim().length > minValue
                    ) {
                        validation.valid = false
                        console.log("Error")
                    }
                }
            }

            if (fieldData.max) {
                const maxValue = typeof fieldData.max === "number" ? fieldData.max : parseInt(fieldData.max)
                if (fieldData.value.trim().length > maxValue) {
                    validation.valid = false
                    console.log("Error")
                }
            }
        } else if (fieldData.type == "number") {
            // Number range validation
            if (fieldData.max !== undefined) {
                const maxValue = typeof fieldData.max === "number" ? fieldData.max : parseInt(fieldData.max)
                if (fieldData.value > maxValue) {
                    validation.valid = false
                    console.log("Error")
                }
            }
            if (fieldData.min !== undefined) {
                const minValue = typeof fieldData.min === "number" ? fieldData.min : parseInt(fieldData.min)
                const minSecondaryValue = fieldData.minsecondary ?? 0
                if (fieldData.minSecondary != undefined || fieldData.minsecondary != undefined) {
                    if (fieldData.value != minValue && fieldData.value < minSecondaryValue) {
                        validation.valid = false
                        console.log("Error")
                    }
                } else if (fieldData.value < minValue) {
                    validation.valid = false
                    console.log("Error")
                }
            }
        } else if (fieldData.type == "select") {
            const opt = fieldData.options?.find((element) => element.value === fieldData.value)
            if (opt && opt.depend) {
                if (interfaceSettings && connectionSettings) {
                    const canshow = checkDependencies(
                        opt.depend,
                        interfaceSettings.current.settings,
                        connectionSettings.current
                    )
                    if (!canshow) {
                        validation.valid = false
                        console.log("Error")
                    }
                }
            }
            if (fieldData.name == "type" && fieldData.value == "camera" && interfaceSettings) {
                //Update camera source automaticaly
                //Note: is there a less complexe way to do ?
                const sourceId = fieldData.id.split("-")[0]
                const extraList = interfaceSettings.current.settings.extracontents
                //look for extra panels entry
                const subextraList =
                    extraList[
                        extraList.findIndex((element: any) => {
                            return element.id == "extracontents"
                        })
                    ].value
                //look for extra panel specific id
                const datavalue =
                    subextraList[
                        subextraList.findIndex((element: any) => {
                            return element.id == sourceId
                        })
                    ].value
                //get source item
                const sourceItemValue =
                    datavalue[
                        datavalue.findIndex((element: any) => {
                            return element.id == `${sourceId}-source`
                        })
                    ]
                //force /snap as source
                sourceItemValue.value = "/snap"
            }
            const index = fieldData.options?.findIndex((element) => {
                return (
                    (parseInt(element.value) === parseInt(fieldData.value) && !isNaN(parseInt(element.value))) ||
                    element.value == fieldData.value
                )
            })
            if (index == -1) {
                validation.valid = false
                console.log("Error")
            }
        }
    }
    if (!validation.valid) {
        if (!fieldData.shortkey) validation.message = T("S42")
    }
    fieldData.haserror = !validation.valid
    if (fieldData.type !== "list") {
        if (fieldData.value === fieldData.initial) {
            fieldData.hasmodified = false
        } else {
            fieldData.hasmodified = true
        }
        if (fieldData.newItem) fieldData.hasmodified = true
    }
    if (
        (isFlashFS !== undefined || isSDFS !== undefined) &&
        setShowSave !== undefined &&
        checkSaveStatus !== undefined
    ) {
        if (isFlashFS || isSDFS) {
            setShowSave(checkSaveStatus())
        } else {
            setShowSave(false)
        }
    }
    if (!fieldData.hasmodified && !fieldData.haserror) {
        validation.message = null
        validation.valid = true
        validation.modified = false
    }
    if (!validation.valid) {
        console.log(fieldData)
    }
    return validation
}

interface InterfaceFieldProps {
    fieldData: FieldData
    validationfn: ((fieldData: FieldData) => ValidationResult) | null
    generateValidation: (fieldData: FieldData) => ValidationResult
}

// Under the Theme field while the top bar's light/dark choice wins over it in this browser
const ThemeOverrideNote: FunctionalComponent<{ theme: string }> = ({ theme }) => {
    const [override, setOverride] = useState(themeOverride)
    useEffect(() => {
        const onChange = () => setOverride(themeOverride())
        window.addEventListener("themechange", onChange)
        return () => window.removeEventListener("themechange", onChange)
    }, [])
    if (!override) return null
    return (
        <div id="themeOverrideNote" class="flex flex-wrap items-center gap-2 px-4 pb-2 text-sm">
            <span class="flex-1">{T(override == "dark" ? "S323" : "S322")}</span>
            <button
                type="button"
                class="btn btn-sm"
                onClick={() => {
                    useUiContextFn.haptic()
                    chooseTheme(theme)
                }}>
                {T("S324")}
            </button>
        </div>
    )
}

const InterfaceField: FunctionalComponent<InterfaceFieldProps> = ({ fieldData, validationfn, generateValidation }) => {
    const [validation, setvalidation] = useState<ValidationResult | undefined>()
    const { label, initial: _initial, type, ...rest } = fieldData
    return (
        <Fragment>
            <Field
                label={T(label || "")}
                type={type}
                validationfn={validationfn}
                inline={type == "boolean" || type == "icon" ? true : false}
                {...rest}
                setValue={(val: any, update: boolean = false) => {
                    if (!update) {
                        fieldData.value = val
                        if (fieldData.id == "theme") chooseTheme(val)
                    }
                    setvalidation(generateValidation(fieldData))
                }}
                validation={validation}
            />
            {fieldData.id == "theme" && <ThemeOverrideNote theme={fieldData.value} />}
        </Fragment>
    )
}

const InterfaceTab = () => {
    const { toasts } = useToastsContext()
    const savePreferences = useSavePreferences()
    const { getInterfaceSettings } = useSettings()
    const { interfaceSettings, connectionSettings } = useSettingsContext()
    const [isLoading, setIsLoading] = useState<boolean>(false)
    const { uisettings } = useUiContext()
    const [count, setCount] = useState(0)
    const [hasErrors, setHasErrors] = useState(false)
    const [undoCount, setUndoCount] = useState(0)
    const inputFile = useRef<HTMLInputElement>(null)
    console.log("Interface")
    const isFlashFS = useSettingsContextFn.getValue("FlashFileSystem") == "none" ? false : true
    const isSDFS = useSettingsContextFn.getValue("SDConnection") == "none" ? false : true

    const generateValidation = (fieldData: FieldData): ValidationResult => {
        const validation = generateValidationGlobal(
            fieldData,
            undefined,
            undefined,
            connectionSettings,
            interfaceSettings
        )
        setCount(countChanges(interfaceSettings.current.settings))
        setHasErrors(JSON.stringify(interfaceSettings.current.settings).includes('"haserror":true'))
        return validation
    }

    // what Save would write
    const settingsToSave = () => exportPreferences(interfaceSettings.current as InterfaceSettingsData, false)

    const getInterface = () => {
        useUiContextFn.haptic()
        setIsLoading(true)
        getInterfaceSettings(setIsLoading)
    }

    const fileSelected = () => {
        const file = inputFile.current?.files?.[0]
        if (file) {
            setIsLoading(true)
            const reader = new FileReader()
            reader.onload = function (e) {
                try {
                    const result = e.target?.result
                    if (typeof result !== "string") {
                        throw new Error("File result is not a string")
                    }
                    const importData = JSON.parse(result)
                    const before = JSON.stringify(settingsToSave())
                    const hadChanges = JSON.stringify(interfaceSettings.current.settings).includes('"hasmodified":true')
                    // An old theme pack value becomes "default" (System): see Helpers/theme.ts
                    if (importData.settings && "theme" in importData.settings)
                        importData.settings.theme = knownTheme(importData.settings.theme)

                    const importResult: ImportPreferencesResult = importPreferencesSection(
                        interfaceSettings.current.settings,
                        importData.settings
                    )
                    interfaceSettings.current.settings = importResult.preferences
                    if (importData.custom) {
                        interfaceSettings.current.custom = importData.custom
                    }
                    if (importData.extensions) {
                        interfaceSettings.current.extensions = importData.extensions
                    }
                    formatPreferences(interfaceSettings.current.settings)
                    // formatting also marks earlier edits as unchanged
                    if (hadChanges || JSON.stringify(settingsToSave()) != before)
                        interfaceSettings.current.isImported = true
                    //console.log("Imported")
                    //console.log(interfaceSettings.current)
                    if (importResult.hasErrors) {
                        toasts.addToast({ content: "S56", type: "error" })
                        console.log("Error")
                    }
                } catch (e) {
                    console.log(e)
                    console.log("Error")
                    toasts.addToast({ content: "S56", type: "error" })
                } finally {
                    setIsLoading(false)
                }
            }
            reader.readAsText(file)
        }
    }

    const SaveSettings = () => {
        // a newly chosen Theme replaces this browser's top-bar light/dark choice (#48). Compared with the theme
        // the page was loaded with: an import also sets the field's initial value (#90)
        const themeChanged =
            useUiContextFn.getValue("theme", interfaceSettings.current.settings) != useUiContextFn.getValue("theme")
        setIsLoading(true)
        savePreferences(settingsToSave(), {
            onSuccess: () => {
                if (themeChanged) clearThemeOverride()
                setTimeout(() => {
                    window.location.reload()
                }, 1000)
            },
            onFail: (error) => {
                setIsLoading(false)
                toasts.addToast({ content: error, type: "error" })
            },
        })
    }
    // Back to the settings as they were loaded
    const undo = () => {
        // an imported file also replaced the dashboard layout and the settings of extensions: only the controller
        // still has those
        if (interfaceSettings.current.isImported) {
            getInterfaceSettings(setIsLoading)
            setIsLoading(true)
            return
        }
        // a chosen theme shows at once, without Save
        const theme = useUiContextFn.getValue("theme")
        if (useUiContextFn.getValue("theme", interfaceSettings.current.settings) != theme) applyTheme(theme)
        interfaceSettings.current.settings = JSON.parse(JSON.stringify(uisettings.current))
        setUndoCount((count) => count + 1)
    }

    const isSaveable = isFlashFS || isSDFS
    const hasChanges = count > 0 || hasErrors || Boolean(interfaceSettings.current.isImported)
    const askFirst = useAskFirst(hasChanges)
    const { settings } = interfaceSettings.current
    return (
        <SettingsLayout
            id="interface"
            title={T("S17")}
            actions={
                <Fragment>
                    <SettingsButton
                        label={T("S50")}
                        tip={T("S23")}
                        icon={<RefreshIcon size={iconSize} />}
                        onClick={askFirst("S50", getInterface)}
                    />
                    <SettingsButton
                        label={T("S54")}
                        tip={T("S55")}
                        icon={<ImportIcon size={iconSize} />}
                        onClick={() => {
                            if (!inputFile.current) return
                            inputFile.current.value = ""
                            inputFile.current.click()
                        }}
                    />
                    <SettingsButton
                        label={T("S52")}
                        tip={T("S53")}
                        icon={<ExportIcon size={iconSize} />}
                        onClick={() => exportPreferences(interfaceSettings.current as InterfaceSettingsData)}
                    />
                </Fragment>
            }
            bar={
                !isLoading &&
                isSaveable &&
                hasChanges && <SettingsBar count={count} hasErrors={hasErrors} onUndo={undo} onSave={SaveSettings} />
            }>
            <input ref={inputFile} type="file" class="hidden" accept=".json" onChange={fileSelected} />
            {isLoading && <Loading large />}
            {!isLoading && settings && (
                // key: after an undo every field starts again from its value
                <Fragment key={undoCount}>
                    {shownSections<FieldData>(settings).map(({ id: sectionId, fields }) => {
                        const Icon = sectionIcons[sectionId]
                        return (
                            <SettingsCard
                                key={sectionId}
                                id={sectionElementId(sectionId)}
                                title={T(sectionTitle(sectionId))}
                                icon={Icon && <Icon size={iconSize} />}>
                                {fields.map((fieldData) =>
                                    fieldData.type == "group" ? (
                                        <FieldGroup
                                            key={fieldData.id}
                                            id={fieldData.id}
                                            // the section has the same name
                                            label={sectionId == "keyboard" ? "" : T(fieldData.label || "")}
                                            depend={fieldData.depend}>
                                            {(Object.values(fieldData.value) as FieldData[]).map((subField) => (
                                                <InterfaceField
                                                    key={subField.id}
                                                    fieldData={subField}
                                                    validationfn={generateValidation}
                                                    generateValidation={generateValidation}
                                                />
                                            ))}
                                        </FieldGroup>
                                    ) : (
                                        <InterfaceField
                                            key={fieldData.id}
                                            fieldData={fieldData}
                                            validationfn={fieldData.type == "list" ? generateValidation : null}
                                            generateValidation={generateValidation}
                                        />
                                    )
                                )}
                            </SettingsCard>
                        )
                    })}
                </Fragment>
            )}
        </SettingsLayout>
    )
}

export {
    InterfaceTab,
    generateValidationGlobal,
    exportPreferences,
    exportPreferencesSection,
    importPreferencesSection,
    formatPreferences,
}

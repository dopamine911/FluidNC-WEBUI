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
import type { FunctionalComponent, JSX } from "preact"
import { Fragment } from "preact"
import { useEffect, useState, useRef } from "preact/hooks"
import { Loading, Progress } from "../../components/Controls"
import { useHttpQueue, useRestartBoard, useTargetCommands } from "../../hooks"
import { useAskFirst } from "../../components/Settings/useAskFirst"
import { T } from "../../components/Translations"
import { getWebSocketService } from "../../hooks/useWebSocketService"
import { SettingsBar, SettingsButton, SettingsCard, SettingsLayout, iconSize } from "../../components/Settings"
import { useUiContext, useModalsContext, useToastsContext, useSettingsContext } from "../../contexts"
import { ChangedIcon, ExportIcon, ImportIcon, PowerIcon, RefreshIcon } from "../../components/Icons"
import { showConfirmationModal, showProgressModal } from "../../components/Modal"
import { Field } from "../../components/Controls"
import { formatStructure } from "./formatHelper"
import { exportFeatures } from "./exportHelper"
import { importFeatures } from "./importHelper"
import { useTargetContextFn } from "../../targets"
import type { ImportResult } from "./importHelper"
import type {
    RawSettingItem,
    SettingFieldProps,
    FeaturesStructure,
    ValidationFieldData,
} from "../../types/settings.types"

// API Response interfaces
interface ESP400Response {
    cmd: number
    status: string
    data?: RawSettingItem[]
}

interface ESP401Response {
    cmd: number
    status: string
    data?: string
}

// Validation result interface
interface ValidationResult {
    message: JSX.Element | string | null
    valid: boolean
    modified: boolean
}

// Progress bar interface
interface ProgressBarRef {
    update?: (value: number) => void
}

interface FeatureFieldProps {
    fieldData: ValidationFieldData
    subsectionId: string
    generateValidation: (fieldData: ValidationFieldData) => ValidationResult | null
}

const FeatureField: FunctionalComponent<FeatureFieldProps> = ({ fieldData, subsectionId, generateValidation }) => {
    const [validation, setvalidation] = useState<ValidationResult | null>()
    const { label, options, initial, prec, ...rest } = fieldData
    const Options = options
        ? options.reduce(
              (acc, curval) => {
                  return [
                      ...acc,
                      {
                          label: T(curval.label),
                          value: curval.value,
                      },
                  ]
              },
              [] as { label: string; value: string }[]
          )
        : null

    return (
        <Field
            label={T(label)}
            options={Options}
            extra={useTargetContextFn.isStaId(subsectionId, label, fieldData) ? "scan" : null}
            initial={initial}
            prec={prec}
            {...rest}
            setValue={(val: string, update?: boolean) => {
                if (!update) fieldData.value = val
                setvalidation(generateValidation(fieldData))
            }}
            validation={validation}
        />
    )
}

// in display order: section, then subsection, then field
const allEntries = (features: FeaturesStructure): ValidationFieldData[] =>
    Object.values(features).flatMap((section) => Object.values(section).flat())

const FeaturesTab = () => {
    const { uisettings } = useUiContext()
    const { toasts } = useToastsContext()
    const { modals } = useModalsContext()
    const { abortRequest } = useHttpQueue()
    const { targetCommands } = useTargetCommands()
    const { featuresSettings } = useSettingsContext()
    const [isLoading, setIsLoading] = useState<boolean>(true)
    const [count, setCount] = useState(0)
    const [hasErrors, setHasErrors] = useState(false)
    const [undoCount, setUndoCount] = useState(0)
    const progressBar: ProgressBarRef = {}
    const [features, setFeatures] = useState<FeaturesStructure>(featuresSettings.current)
    const inputFile = useRef<HTMLInputElement>(null)
    const reStartBoard = useRestartBoard()

    const getFeatures = () => {
        setIsLoading(true)
        const callbacks = {
            onSuccess: (result: string) => {
                try {
                    const jsonResult: ESP400Response = JSON.parse(result)
                    if (!jsonResult || jsonResult.cmd != 400 || jsonResult.status == "error" || !jsonResult.data) {
                        toasts.addToast({
                            content: T("S194"),
                            type: "error",
                        })
                        return
                    }
                    const feat = formatStructure(jsonResult.data)
                    featuresSettings.current = { ...feat }
                    setFeatures(featuresSettings.current)
                } catch (e) {
                    console.log(e, T("S21"))
                    toasts.addToast({ content: T("S21"), type: "error" })
                } finally {
                    setIsLoading(false)
                }
            },
            onFail: (error: string) => {
                setIsLoading(false)
                console.log(error)
                toasts.addToast({ content: error, type: "error" })
            },
        }
        targetCommands("[ESP400]json=yes", undefined, { echo: false }, callbacks)
    }

    /**
     * *Aborts the save request and displays an error message.*
     */
    function abortSave() {
        abortRequest("ESP401")
        toasts.addToast({ content: T("S175"), type: "error" })
        endProgression(false)
    }

    /**
     * * Remove the progression modal from the DOM.
     * * Set the `isLoading` flag to `false`.
     * * If the `needrestart` flag is `true`, show a confirmation modal asking the user if they want to
     * restart the board
     * @param needrestart - If true, the board will ask for restart after the progression is finished.
     */
    function endProgression(needrestart: boolean) {
        modals.removeModal(modals.getModalIndex("progression"))
        setIsLoading(false)
        // after a loss the last setting may not have arrived
        if (needrestart && !getWebSocketService()?.isLost()) {
            showConfirmationModal({
                modals,
                title: T("S58"),
                content: T("S174"),
                button1: { cb: reStartBoard, text: T("S27") },
                button2: { text: T("S28") },
            })
        }
    }

    /**
     * It sends a command to the ESP to save the current value of the entry to the ESP's memory
     * @param entry - the entry to save
     * @param index - the index of the current entry in the list of entries
     * @param total - the total number of entries to save
     * @param needrestart - If true, the ESP will be restarted after the save.
     */
    function saveEntry(entry: SettingFieldProps, index: number, total: number, needrestart: boolean) {
        const callbacks = {
            onSuccess: (result: string) => {
                try {
                    if (progressBar.update && typeof progressBar.update === "function") progressBar.update(index + 1)
                    const jsonResult: ESP401Response = JSON.parse(result)
                    if (!jsonResult || jsonResult.cmd != 401 || jsonResult.status == "error" || !jsonResult.data) {
                        if (jsonResult.cmd != 401)
                            toasts.addToast({
                                content: T("S194"),
                                type: "error",
                            })
                        else if (jsonResult.status == "error") {
                            let content = T("S195")
                            if (typeof jsonResult.data === "string") {
                                content += `: ${T(jsonResult.data)}`
                            }
                            toasts.addToast({
                                content: content,
                                type: "error",
                            })
                        }
                        return
                    }
                    entry.initial = entry.value
                } catch (e) {
                    console.log(e)
                    toasts.addToast({ content: String(e), type: "error" })
                } finally {
                    if (index == total - 1) {
                        endProgression(needrestart)
                    }
                }
            },
            onFail: (error: string) => {
                if (progressBar.update && typeof progressBar.update === "function") progressBar.update(index + 1)
                console.log(error)
                toasts.addToast({ content: error, type: "error" })
                if (index == total - 1) {
                    endProgression(needrestart)
                }
            },
        }
        let cmd = `[ESP401]P=${entry.id} T=${entry.cast} V=${entry.value
            .toString()
            .replaceAll("\\", "\\\\")
            .replaceAll(" ", "\\ ")} json=yes`
        targetCommands(cmd, undefined, { id: "ESP401" }, callbacks)
    }

    /**
     * Save the settings to the board
     */
    function SaveSettings() {
        const changed = allEntries(features).filter((entry) => entry.initial != entry.value)
        const total = changed.length
        // the last answer ends the progress dialog: without a request it would stay open (#22)
        if (total == 0) return
        setIsLoading(true)
        const needrestart = changed.some((entry) => entry.needRestart == "1")
        showProgressModal({
            modals,
            title: T("S91"),
            button1: { cb: abortSave, text: T("S28") },
            content: <Progress progressBar={progressBar} max={total} />,
        })
        changed.forEach((entry, index) => saveEntry(entry, index, total, needrestart))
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
                    const importResult: ImportResult = importFeatures(featuresSettings.current, importData)
                    featuresSettings.current = importResult.features
                    if (importResult.hasErrors) {
                        toasts.addToast({ content: "S56", type: "error" })
                    }
                    setFeatures(featuresSettings.current)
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

    /**
     * Generate validation for a field
     * @param fieldData - The data for the field.
     * @returns The validation object
     */
    const generateValidation = (fieldData: ValidationFieldData): ValidationResult | null => {
        let validation: ValidationResult = {
            message: <ChangedIcon style={{ width: "1rem", height: "1rem" }} />,
            valid: true,
            modified: true,
        }

        if (fieldData.type === "text") {
            if (fieldData.cast === "A") {
                // IP address validation
                if (
                    !/^(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/.test(
                        fieldData.value
                    )
                ) {
                    validation.valid = false
                }
            } else {
                // Text length validation
                const minLength = fieldData.min ?? 0
                const textLength = fieldData.value.trim().length

                if (textLength < minLength) {
                    validation.valid = false
                } else if (
                    fieldData.minSecondary !== undefined &&
                    textLength < fieldData.minSecondary &&
                    textLength > minLength
                ) {
                    validation.valid = false
                }

                if (fieldData.max !== undefined && textLength > fieldData.max) {
                    validation.valid = false
                }
            }
        } else if (fieldData.type === "number") {
            // Precision validation
            if (fieldData.prec !== undefined) {
                const valueNum = parseFloat(fieldData.value)
                const precisionNum = parseInt(fieldData.prec)
                if (valueNum !== parseFloat(valueNum.toFixed(precisionNum))) {
                    validation.valid = false
                }
            }

            // Empty check
            if (fieldData.value.trim().length === 0) {
                validation.valid = false
            }

            // Range validation
            const min = fieldData.min ?? -2000000000
            const max = fieldData.max ?? 2000000000

            if (max < min) {
                // Invalid range, disable validation by setting large range
                fieldData.min = -2000000000
                fieldData.max = 2000000000
            } else {
                const numValue = parseFloat(fieldData.value)
                if (numValue > max) {
                    validation.valid = false
                }
                if (numValue < min) {
                    validation.valid = false
                }
            }
        } else if (fieldData.type === "select") {
            if (fieldData.options) {
                const foundIndex = fieldData.options.findIndex((element) => element.value === fieldData.value)
                if (foundIndex === -1) {
                    validation.valid = false
                }
            } else {
                validation.valid = false
            }
        }

        if (!validation.valid) {
            validation.message = T("S42")
        }

        // Track validation state
        fieldData.haserror = !validation.valid

        // Check if value was modified
        if (fieldData.value === fieldData.initial) {
            fieldData.hasmodified = false
        } else {
            if (fieldData.type === "number" && parseFloat(fieldData.value) === parseFloat(fieldData.initial)) {
                fieldData.hasmodified = false
            } else {
                fieldData.hasmodified = true
            }
        }

        const entries = allEntries(features)
        setCount(entries.filter(({ hasmodified }) => hasmodified).length)
        setHasErrors(entries.some(({ haserror }) => haserror))
        if (!fieldData.hasmodified && !fieldData.haserror) return null
        return validation
    }

    useEffect(() => {
        if (featuresSettings.current && Object.keys(featuresSettings.current).length != 0) {
            setFeatures(featuresSettings.current)
            setIsLoading(false)
        } else {
            if (uisettings.getValue("autoload")) {
                getFeatures()
            } else setIsLoading(false)
        }
    }, [])
    const undo = () => {
        for (const entry of allEntries(features)) {
            entry.value = entry.initial
            entry.hasmodified = false
            entry.haserror = false
        }
        setCount(0)
        setHasErrors(false)
        setUndoCount((undone) => undone + 1)
    }

    const askRestart = () =>
        showConfirmationModal({
            modals,
            title: T("S58"),
            content: T("S59"),
            button1: { cb: reStartBoard, text: T("S27") },
            button2: { text: T("S28") },
        })

    const askFirst = useAskFirst(count > 0 || hasErrors)
    const hasFeatures = Object.keys(features).length != 0
    return (
        <SettingsLayout
            id="features"
            title={T("S36")}
            actions={
                !isLoading && (
                    <Fragment>
                        <SettingsButton
                            label={T("S50")}
                            tip={T("S23")}
                            icon={<RefreshIcon size={iconSize} />}
                            onClick={askFirst("S50", getFeatures)}
                        />
                        {hasFeatures && (
                            <Fragment>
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
                                    onClick={() => exportFeatures(featuresSettings.current)}
                                />
                                <SettingsButton
                                    label={T("S58")}
                                    tip={T("S59")}
                                    icon={<PowerIcon size={iconSize} />}
                                    onClick={askRestart}
                                />
                            </Fragment>
                        )}
                    </Fragment>
                )
            }
            bar={
                !isLoading &&
                (count > 0 || hasErrors) && (
                    <SettingsBar count={count} hasErrors={hasErrors} onUndo={undo} onSave={SaveSettings} />
                )
            }>
            <input ref={inputFile} type="file" class="hidden" accept=".json" onChange={fileSelected} />
            {isLoading && <Loading large />}
            {!isLoading && (
                // key: after an undo every field starts again from its value
                <Fragment key={undoCount}>
                    {Object.entries(features).flatMap(([sectionId, section]) =>
                        Object.entries(section).map(([subsectionId, subSection]) => (
                            <SettingsCard
                                key={`${sectionId}/${subsectionId}`}
                                title={T(subsectionId)}
                                controls={<span class="badge badge-sm me-2">{T(sectionId)}</span>}>
                                {subSection.map((fieldData) => (
                                    <FeatureField
                                        key={fieldData.id}
                                        fieldData={fieldData}
                                        subsectionId={subsectionId}
                                        generateValidation={generateValidation}
                                    />
                                ))}
                            </SettingsCard>
                        ))
                    )}
                </Fragment>
            )}
        </SettingsLayout>
    )
}

export { FeaturesTab }

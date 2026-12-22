/*
 MachineSettings.tsx - ESP3D WebUI Target file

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
import { useEffect, useState } from "preact/hooks"
import { T } from "../../../components/Translations"
import { processor } from "./processor"
import { useTargetCommands } from "../../../hooks"
import { useToastsContext, useUiContext, useUiContextFn } from "../../../contexts"
import { Target } from "./index"
import { formatFileSizeToString } from "../../../components/Helpers"
import { Field, Loading, ButtonImg, CenterLeft } from "../../../components/Controls"
import { RefreshCcw, XCircle, Send, Flag } from "preact-feather"
import { CMD } from "./CMD-source"

type MachineSettingElement = {
    type?: string
    value?: string
    initial?: string
    cmd?: string
    hasmodified?: boolean
    haserror?: boolean
}

const machineSettings: { cache: any[] } = { cache: [] }

type MachineValidation = {
    message: JSX.Element | string | null
    valid: boolean
    modified: boolean
}

interface MachineSettingFieldProps {
    element: MachineSettingElement
    sendCommand: (element: MachineSettingElement, setvalidation: (v: MachineValidation) => void) => void
    generateValidation: (fieldData: MachineSettingElement) => MachineValidation
}

const MachineSettingField: FunctionalComponent<MachineSettingFieldProps> = ({
    element,
    sendCommand,
    generateValidation,
}) => {
    const [validation, setvalidation] = useState<MachineValidation | undefined>()
    const button = (
        <ButtonImg
            group
            icon={<Send />}
            label={T("S81")}
            tooltip
            data-tip={T("S82")}
            onClick={() => {
                useUiContextFn.haptic()
                sendCommand(element, setvalidation)
            }}
        />
    )
    return (
        <Field
            type={element.type}
            value={element.value}
            setValue={(val: string, update: boolean = false) => {
                if (!update) {
                    element.value = val
                }
                setvalidation(generateValidation(element))
            }}
            validation={validation}
            // only while the field has a valid unsent change (FormGroup's has-modification)
            button={validation?.valid && validation.modified ? button : undefined}
        />
    )
}

const MachineSettings = () => {
    const [isLoading, setIsLoading] = useState(false)
    const [collected, setCollected] = useState("0 B")
    const { sendSerialCmd } = useTargetCommands()
    const { uisettings } = useUiContext()
    const { toasts } = useToastsContext()

    const processCallBack = (_data: string, total: number) => {
        setCollected(formatFileSizeToString(total))
    }

    const processFeedback = (feedback: any) => {
        if (feedback.status) {
            if (feedback.status == "error") {
                console.log("got error")
                toasts.addToast({
                    content: feedback.content ? `${T("S22")}:${T(feedback.content)}` : T("S4"),
                    type: "error",
                })
            } else if (feedback.command == "eeprom") {
                machineSettings.cache = CMD.command("formatEeprom", feedback.content)
            }
        }
        setIsLoading(false)
    }

    const onCancel = (_e?: any) => {
        useUiContextFn.haptic()
        toasts.addToast({
            content: T("S175"),
            type: "error",
        })
        processor.stopCatchResponse()
        machineSettings.cache = []
        setIsLoading(false)
    }

    const onRefresh = (e?: any) => {
        if (e) useUiContextFn.haptic()
        //get command
        const response = CMD.command("eeprom")
        //send query
        if (processor.startCatchResponse("CMD", "eeprom", processFeedback, null, processCallBack)) {
            setCollected("0 B")
            setIsLoading(true)
            sendSerialCmd(response.cmd, () => {})
        }
    }

    const sendCommand = (element: MachineSettingElement, setvalidation: (v: MachineValidation) => void) => {
        sendSerialCmd(`${element.cmd}=${(element.value || "").trim()}`, () => {
            element.initial = element.value
            setvalidation(generateValidation(element))
        })
        //TODO: Should answer be checked ?
    }

    const generateValidation = (fieldData: MachineSettingElement) => {
        const validation: { message: any; valid: boolean; modified: boolean } = {
            message: <Flag style={{ width: "1rem", height: "1rem" }} />,
            valid: true,
            modified: true,
        }
        if (fieldData.type == "text") {
            if (fieldData.value == fieldData.initial) {
                fieldData.hasmodified = false
            } else {
                fieldData.hasmodified = true
            }
            if ((fieldData.value || "").trim().length == 0) validation.valid = false
        }
        if (!validation.valid) {
            validation.message = T("S42")
        }
        fieldData.haserror = !validation.valid
        //setShowSave(checkSaveStatus());
        if (!fieldData.hasmodified && !fieldData.haserror) {
            validation.message = null
            validation.valid = true
            validation.modified = false
        }
        return validation
    }
    useEffect(() => {
        if (uisettings.getValue("autoload") && (machineSettings.cache as any) == "") {
            setIsLoading(true)
            //avoid race condition with websocket
            setTimeout(() => {
                onRefresh()
            }, 1000)
        }
    }, [])

    return (
        <div class="tw:w-full tw:mx-auto tw:px-2">
            <h4 class="tw:hidden tw:mobile:block">{Target}</h4>
            <div class="tw:m-2" />
            <div style={{ textAlign: "center" }}>
                {isLoading && (
                    <Fragment>
                        <Loading class="tw:m-2" />
                        <div>{collected}</div>
                        <ButtonImg
                            donotdisable
                            icon={<XCircle />}
                            label={T("S28")}
                            tooltip
                            data-tip={T("S28")}
                            onClick={onCancel}
                        />
                    </Fragment>
                )}
                {!isLoading && (
                    <div class="tw:m-2" style={{ textAlign: "center" }}>
                        {machineSettings.cache.length > 0 && (
                            <div>
                                <CenterLeft bordered>
                                    {machineSettings.cache.map((element: MachineSettingElement, index: number) => {
                                        if ((element as any).type == "comment")
                                            return (
                                                <div
                                                    key={`comment-${index}`}
                                                    class="tw:text-primary tw:bg-base-200 tw:pl-2 tw:m-1">
                                                    {T(element.value)}({element.value})
                                                </div>
                                            )
                                        return (
                                            <div key={`field-${index}`} class="tw:m-1">
                                                <MachineSettingField
                                                    element={element}
                                                    sendCommand={sendCommand}
                                                    generateValidation={generateValidation}
                                                />
                                            </div>
                                        )
                                    })}
                                </CenterLeft>
                            </div>
                        )}

                        <ButtonImg
                            icon={<RefreshCcw />}
                            label={T("S50")}
                            tooltip
                            data-tip={T("S23")}
                            onClick={onRefresh}
                        />
                    </div>
                )}
            </div>
        </div>
    )
}

export { MachineSettings, machineSettings }

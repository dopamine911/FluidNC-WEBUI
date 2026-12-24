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
import { useEffect, useState } from "preact/hooks"
import { T } from "../../../components/Translations"
import { processor } from "./processor"
import { useTargetCommands } from "../../../hooks"
import { useToastsContext, useUiContext, useUiContextFn } from "../../../contexts"
import { Target } from "./index"
import { formatFileSizeToString } from "../../../components/Helpers"
import { Field, Loading, ButtonImg } from "../../../components/Controls"
import { CancelIcon, ChangedIcon, MachineIcon, RefreshIcon, SendIcon } from "../../../components/Icons"
import { SettingsButton, SettingsCard, SettingsLayout, iconSize } from "../../../components/Settings"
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
    const name = element.cmd ?? ""
    const description = T(name)
    const button = (
        <ButtonImg
            group
            icon={<SendIcon />}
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
            id={name}
            label={name}
            // without a translation T gives back the name
            help={description != name ? description : undefined}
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

    const onCancel = () => {
        toasts.addToast({
            content: T("S175"),
            type: "error",
        })
        processor.stopCatchResponse()
        machineSettings.cache = []
        setIsLoading(false)
    }

    const onRefresh = () => {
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
            message: <ChangedIcon style={{ width: "1rem", height: "1rem" }} />,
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
        <SettingsLayout
            id="machineSettings"
            title={Target}
            actions={
                isLoading ? (
                    <SettingsButton
                        class="do-not-disable"
                        label={T("S28")}
                        icon={<CancelIcon size={iconSize} />}
                        onClick={onCancel}
                    />
                ) : (
                    <SettingsButton
                        label={T("S50")}
                        tip={T("S23")}
                        icon={<RefreshIcon size={iconSize} />}
                        onClick={onRefresh}
                    />
                )
            }>
            {isLoading && (
                <div class="text-center">
                    <Loading class="m-2" />
                    <div>{collected}</div>
                </div>
            )}
            {!isLoading && machineSettings.cache.length > 0 && (
                <SettingsCard title="$$" icon={<MachineIcon size={iconSize} />}>
                    {machineSettings.cache
                        // the comment before each setting is its name, which the row has as its label
                        .filter(({ type }: MachineSettingElement) => type != "comment")
                        .map((element: MachineSettingElement) => (
                            <MachineSettingField
                                key={element.cmd}
                                element={element}
                                sendCommand={sendCommand}
                                generateValidation={generateValidation}
                            />
                        ))}
                </SettingsCard>
            )}
        </SettingsLayout>
    )
}

export { MachineSettings, machineSettings }

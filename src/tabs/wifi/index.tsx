/*
 index.tsx - ESP3D WebUI WiFi Settings Tab

 Copyright (c) 2025 Mike Melancon. All rights reserved.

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
import { Fragment } from "preact"
import { useState, useEffect } from "preact/hooks"
import { AccessPointIcon, NetworkIcon, RefreshIcon, WifiIcon } from "../../components/Icons"
import { useToastsContext } from "../../contexts"
import { Loading } from "../../components/Controls"
import Input from "../../components/Controls/Fields/Input"
import Select from "../../components/Controls/Fields/Select"
import {
    SettingsBar,
    SettingsButton,
    SettingsCard,
    SettingsLayout,
    SettingsRow,
    iconSize,
    textControlClass,
} from "../../components/Settings"
import { useAskFirst } from "../../components/Settings/useAskFirst"
import { T } from "../../components/Translations"
import WifiStats from "./WifiStats"
import { getWebSocketService } from "../../hooks/useWebSocketService"
import type { Settings } from "../../Services/Commands/GetSettingsCommand"
import { GetSettingsCommand } from "../../Services/Commands/GetSettingsCommand"
import { Command } from "../../Services/Commands/Command"
import { useTargetCommands } from "../../hooks"
import { decodeSettingValue, encodeSettingValue } from "./settingValue"
import { form, withEdit, withoutEdits } from "./unsavedEdits"

export type SystemStats = {
    version?: string
    ip?: string
    hostname?: string
    ipMode?: string
    gateway?: string
    netmask?: string
    dns?: string
    channel?: string
    signal?: string
    apSSID?: string
    wifiMode?: string
    flashSize?: string
    cpuTemperature?: string
    currentWifiMode?: string
    connectedTo?: string
}

interface WifiField {
    // its name in Settings
    name: keyof Settings
    // FluidNC's name for it
    command: string
    id: string
    label: string
    type?: "text" | "password"
    // a select instead of a text field
    options?: { label: string; value: string }[]
    // "scan": with a list of the networks in range
    extra?: string
}

const asOptions = (values: string[]) => values.map((value) => ({ label: value, value }))

// Saved in this order
const machineFields: WifiField[] = [
    { name: "hostname", command: "$Hostname", id: "hostname", label: "Hostname" },
    {
        name: "wifiMode",
        command: "$WiFi/Mode",
        id: "wifiMode",
        label: "WiFi mode",
        options: [
            { label: "Off", value: "Off" },
            { label: "Client station (fallback to access point)", value: "STA>AP" },
            { label: "Client station", value: "STA" },
            { label: "Access point", value: "AP" },
        ],
    },
]
const stationFields: WifiField[] = [
    { name: "stationSSID", command: "$Sta/SSID", id: "ssid_sta", label: "SSID", extra: "scan" },
    { name: "stationPassword", command: "$Sta/Password", id: "password_sta", label: "Password", type: "password" },
    {
        name: "stationMinSecurity",
        command: "$Sta/MinSecurity",
        id: "minSecurity_sta",
        label: "Min security",
        options: asOptions(["OPEN", "WEP", "WPA-PSK", "WPA-WPA2-PSK", "WPA2-ENTERPRISE", "WPA2-PSK"]),
    },
    {
        name: "stationIpMode",
        command: "$Sta/IPMode",
        id: "ipMode_sta",
        label: "IP mode",
        options: asOptions(["DHCP", "Static"]),
    },
]
// only with a static address
const stationAddressFields: WifiField[] = [
    { name: "stationIP", command: "$Sta/IP", id: "ip_sta", label: "IP address" },
    { name: "stationGateway", command: "$Sta/Gateway", id: "gateway_sta", label: "Gateway" },
    { name: "stationNetmask", command: "$Sta/Netmask", id: "netmask_sta", label: "Netmask" },
]
const countries =
    "01 AT AU BE BG BR CA CH CN CY CZ DE DK EE ES FI FR GB GR HK HR HU IE IN IS IT JP KR LI LT LU LV MT MX NL NO NZ PL PT RO SE SI SK TW US"
const accessPointFields: WifiField[] = [
    { name: "apSSID", command: "$AP/SSID", id: "ssid_ap", label: "SSID" },
    { name: "apPassword", command: "$AP/Password", id: "password_ap", label: "Password", type: "password" },
    {
        name: "apCountry",
        command: "$AP/Country",
        id: "country_ap",
        label: "Country",
        options: asOptions(countries.split(" ")),
    },
    { name: "apChannel", command: "$AP/Channel", id: "channel_ap", label: "Channel" },
    { name: "apIP", command: "$AP/IP", id: "ip_ap", label: "IP address" },
]
const allFields = [...machineFields, ...stationFields, ...stationAddressFields, ...accessPointFields]

const WifiTab = () => {
    const [isLoading, setIsLoading] = useState<boolean>(true)
    const [isSaving, setIsSaving] = useState<boolean>(false)
    const { targetCommands } = useTargetCommands()
    const controllerService = getWebSocketService()
    const { toasts } = useToastsContext()
    // as FluidNC has them
    const [originalSettings, setOriginalSettings] = useState<Settings>({})
    const [edits, setEditsState] = useState<Settings>(form.edits)
    const setEdits = (next: Settings): void => {
        form.edits = next
        setEditsState(next)
    }
    const values: Settings = { ...originalSettings, ...edits }
    const [wifiStats, setWifiStats] = useState<SystemStats>({})

    const changed = allFields.filter(({ name }) => (values[name] ?? "") !== (originalSettings[name] ?? ""))

    const askFirst = useAskFirst(changed.length > 0)

    const getParam = (data: any, param: string): string | undefined => {
        return data?.find((field: any) => field.id.replace(": ", "") === param)?.value
    }

    // done: the edits that are saved or given up
    const loadSettings = async (done: Settings = {}) => {
        setIsLoading(true)
        try {
            const command = await controllerService?.send(new GetSettingsCommand())
            const settings = { ...command?.getSettings() }
            for (const { name } of allFields) settings[name] = decodeSettingValue(settings[name] ?? "")
            setOriginalSettings(settings)
            setEdits(withoutEdits(form.edits, done))
        } catch (error) {
            console.error("Failed to load WiFi settings:", error)
        } finally {
            setIsLoading(false)
        }
    }

    const getWifiStats = (): void => {
        targetCommands(
            "[ESP420]json=yes",
            undefined,
            { echo: false },
            {
                onSuccess: (result: any) => {
                    const jsonResult = JSON.parse(result)
                    if (jsonResult.cmd != 420 || jsonResult.status == "error" || !jsonResult.data) {
                        toasts.addToast({ content: T("S194"), type: "error" })
                        return
                    }

                    const wifiStatistics = {
                        version: getParam(jsonResult.data, "FWversion"),
                        ip: getParam(jsonResult.data, "IP"),
                        hostname: getParam(jsonResult.data, "Hostname"),
                        ipMode: getParam(jsonResult.data, "IP Mode"),
                        gateway: getParam(jsonResult.data, "Gateway"),
                        netmask: getParam(jsonResult.data, "Mask"),
                        dns: getParam(jsonResult.data, "DNS"),
                        channel: getParam(jsonResult.data, "Channel"),
                        signal: getParam(jsonResult.data, "Signal"),
                        wifiMode: getParam(jsonResult.data, "Current WiFi Mode"),
                        flashSize: getParam(jsonResult.data, "Flash Size"),
                        cpuTemperature: getParam(jsonResult.data, "CPU Temperature"),
                        currentWifiMode: getParam(jsonResult.data, "Current WiFi Mode"),
                        apSSID: getParam(jsonResult.data, "SSID"),
                        connectedTo: getParam(jsonResult.data, "Connected to"),
                    }
                    setWifiStats(wifiStatistics)
                },
                onFail: (error: any) => {
                    toasts.addToast({ content: error, type: "error" })
                    console.log(error)
                },
            }
        )
    }

    const sendChanges = async () => {
        setIsSaving(true)
        const refused: string[] = []
        try {
            for (const { name, command } of changed) {
                const { response } = (await controllerService?.send(
                    new Command(`${command}=${encodeSettingValue(values[name] ?? "")}`)
                )) ?? { response: [] }
                if (!response.some((line) => line.startsWith("ok"))) refused.push(command)
            }
            // what FluidNC really has now
            await loadSettings(edits)
        } catch (error) {
            console.error("Failed to save settings:", error)
            toasts.addToast({ content: String(error), type: "error" })
        } finally {
            setIsSaving(false)
        }
        if (refused.length > 0) toasts.addToast({ content: `${T("S346")}: ${refused.join(", ")}`, type: "error" })
    }

    const saveSettings = (): void => {
        form.saving = sendChanges().finally(() => {
            form.saving = null
        })
    }

    useEffect(() => {
        const open = async () => {
            await form.saving
            await loadSettings()
        }
        open()
        getWifiStats()
    }, [])

    const row = ({ name, id, label, type = "text", options, extra }: WifiField) => {
        const value = values[name] ?? ""
        const control = {
            id,
            value,
            disabled: isSaving,
            // null: only asks for the state again
            setValue: (next: string | number | null) => {
                if (next !== null) setEdits(withEdit(form.edits, originalSettings, name, String(next)))
            },
        }
        return (
            <SettingsRow
                key={id}
                controlId={id}
                label={label}
                state={changed.some((field) => field.name == name) ? "has-modification" : ""}
                controlClass={textControlClass}>
                {options ? <Select {...control} options={options} /> : <Input {...control} type={type} extra={extra} />}
            </SettingsRow>
        )
    }

    const { wifiMode } = values
    return (
        <SettingsLayout
            id="wifi"
            title="WiFi"
            actions={
                !isLoading && (
                    <SettingsButton
                        label={T("S50")}
                        tip={T("S23")}
                        icon={<RefreshIcon size={iconSize} />}
                        disabled={isSaving}
                        onClick={askFirst("S50", () => {
                            loadSettings(form.edits)
                            getWifiStats()
                        })}
                    />
                )
            }
            bar={
                !isLoading &&
                changed.length > 0 && (
                    <SettingsBar
                        count={changed.length}
                        disabled={isSaving}
                        onUndo={() => setEdits({})}
                        onSave={saveSettings}
                    />
                )
            }>
            {isLoading ? (
                <Loading large />
            ) : (
                <Fragment>
                    <WifiStats stats={wifiStats} />
                    <SettingsCard title="Network" icon={<NetworkIcon size={iconSize} />}>
                        {machineFields.map(row)}
                    </SettingsCard>
                    {(wifiMode === "STA>AP" || wifiMode === "STA") && (
                        <SettingsCard title="Client station" icon={<WifiIcon size={iconSize} />}>
                            {stationFields.map(row)}
                            {values.stationIpMode === "Static" && stationAddressFields.map(row)}
                        </SettingsCard>
                    )}
                    {(wifiMode === "STA>AP" || wifiMode === "AP") && (
                        <SettingsCard title="Access point" icon={<AccessPointIcon size={iconSize} />}>
                            {accessPointFields.map(row)}
                        </SettingsCard>
                    )}
                </Fragment>
            )}
        </SettingsLayout>
    )
}

export { WifiTab }

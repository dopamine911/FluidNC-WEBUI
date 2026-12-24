/*
 WifiStats.tsx - WiFi Statistics Display Component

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

import type { FunctionalComponent } from "preact"
import { ConnectionIcon } from "../../components/Icons"
import { SettingsCard, iconSize } from "../../components/Settings"

interface WiFiStatsData {
    currentWifiMode?: string
    signal?: string | number
    connectedTo?: string
    apSSID?: string
    ip?: string
    netmask?: string
    gateway?: string
}

// How the machine is connected now, whatever the form below says
const WifiStats: FunctionalComponent<{ stats: WiFiStatsData }> = ({ stats }) => {
    const facts = [
        { label: "WiFi mode", value: stats.currentWifiMode },
        { label: "Signal", value: stats.signal },
        { label: "SSID", value: stats.connectedTo ?? stats.apSSID },
        { label: "IP address", value: stats.ip },
        { label: "Netmask", value: stats.netmask },
        { label: "Gateway", value: stats.gateway },
    ]
    return (
        <SettingsCard title="Connection now" icon={<ConnectionIcon size={iconSize} />}>
            <dl class="grid grid-cols-1 sm:grid-cols-2 gap-x-8 m-0 px-4 py-2 border-t border-base-300">
                {facts.map(({ label, value }) => (
                    <div key={label} class="flex justify-between gap-4 py-1">
                        <dt class="opacity-80">{label}</dt>
                        <dd class="m-0 text-end wrap-anywhere select-text">{value ?? "–"}</dd>
                    </div>
                ))}
            </dl>
        </SettingsCard>
    )
}

export default WifiStats

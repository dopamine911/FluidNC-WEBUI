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

import type { FunctionalComponent, TargetedMouseEvent } from "preact"
import { Fragment } from "preact"
import { ButtonImg } from "../../components/Controls"
import { RefreshCw } from "preact-feather"
import { useUiContextFn } from "../../contexts"
import { T } from "../../components/Translations"

interface WiFiStatsData {
    currentWifiMode?: string
    signal?: string | number
    connectedTo?: string
    apSSID?: string
    ip?: string
    netmask?: string
    gateway?: string
}

interface WifiStatsProps {
    stats: WiFiStatsData
    onRefresh: () => void
}

const WifiStats: FunctionalComponent<WifiStatsProps> = ({ stats, onRefresh }) => {
    return (
        <Fragment>
            <div
                class="tw:card tw:card-border tw:border-base-300 tw:flex-col"
                style={{ background: "var(--highlight-color)" }}>
                <div class="tw:flex tw:flex-auto tw:flex-col tw:p-4">
                    <div class="tw:w-full tw:mx-auto tw:px-2">
                        <div class="tw:flex tw:flex-wrap tw:-mx-2">
                            <div class="tw:max-w-full tw:px-2 tw:flex-none tw:w-10/12 tw:max-xs:basis-full tw:max-xs:w-full">
                                <div class="tw:flex tw:flex-wrap tw:-mx-2">
                                    <div class="tw:max-w-full tw:px-2 tw:flex-none tw:w-11/12 tw:max-xs:basis-full tw:max-xs:w-full">
                                        {" "}
                                        <h4>WiFi Statistics</h4>
                                    </div>
                                    <div class="tw:max-w-full tw:px-2 tw:flex-none tw:w-1/12 tw:max-xs:basis-full tw:max-xs:w-full">
                                        {" "}
                                        <ButtonImg
                                            tooltip
                                            className="tw:px-2"
                                            data-tip={T("S23")}
                                            icon={<RefreshCw />}
                                            onClick={(e: TargetedMouseEvent<HTMLButtonElement>) => {
                                                useUiContextFn.haptic()
                                                e.currentTarget.blur()
                                                onRefresh()
                                            }}
                                        />
                                    </div>
                                </div>
                                <div class="tw:flex tw:flex-wrap tw:-mx-2">
                                    <div class="tw:max-w-full tw:px-2 tw:flex-none tw:w-3/12 tw:max-xs:basis-full tw:max-xs:w-full">
                                        {" "}
                                        <b>WiFi mode:</b>
                                    </div>
                                    <div class="tw:max-w-full tw:px-2 tw:flex-none tw:w-9/12 tw:max-xs:basis-full tw:max-xs:w-full">
                                        {stats?.currentWifiMode}
                                    </div>
                                </div>
                                <div class="tw:flex tw:flex-wrap tw:-mx-2">
                                    <div class="tw:max-w-full tw:px-2 tw:flex-none tw:w-3/12 tw:max-xs:basis-full tw:max-xs:w-full">
                                        {" "}
                                        <b>Signal:</b>
                                    </div>
                                    <div class="tw:max-w-full tw:px-2 tw:flex-none tw:w-9/12 tw:max-xs:basis-full tw:max-xs:w-full">
                                        {stats?.signal}
                                    </div>
                                </div>
                                <div class="tw:flex tw:flex-wrap tw:-mx-2">
                                    <div class="tw:max-w-full tw:px-2 tw:flex-none tw:w-3/12 tw:max-xs:basis-full tw:max-xs:w-full">
                                        {" "}
                                        <b>SSID:</b>
                                    </div>
                                    <div class="tw:max-w-full tw:px-2 tw:flex-none tw:w-9/12 tw:max-xs:basis-full tw:max-xs:w-full">
                                        {stats?.connectedTo ?? stats?.apSSID ?? "—"}
                                    </div>
                                </div>
                                <div class="tw:flex tw:flex-wrap tw:-mx-2">
                                    <div class="tw:max-w-full tw:px-2 tw:flex-none tw:w-3/12 tw:max-xs:basis-full tw:max-xs:w-full">
                                        {" "}
                                        <b>IP:</b>
                                    </div>
                                    <div class="tw:max-w-full tw:px-2 tw:flex-none tw:w-9/12 tw:max-xs:basis-full tw:max-xs:w-full">
                                        {stats?.ip}
                                    </div>
                                </div>
                                <div class="tw:flex tw:flex-wrap tw:-mx-2">
                                    <div class="tw:max-w-full tw:px-2 tw:flex-none tw:w-3/12 tw:max-xs:basis-full tw:max-xs:w-full">
                                        {" "}
                                        <b>Netmask:</b>
                                    </div>
                                    <div class="tw:max-w-full tw:px-2 tw:flex-none tw:w-9/12 tw:max-xs:basis-full tw:max-xs:w-full">
                                        {stats?.netmask}
                                    </div>
                                </div>
                                <div class="tw:flex tw:flex-wrap tw:-mx-2">
                                    <div class="tw:max-w-full tw:px-2 tw:flex-none tw:w-3/12 tw:max-xs:basis-full tw:max-xs:w-full">
                                        {" "}
                                        <b>Gateway:</b>
                                    </div>
                                    <div class="tw:max-w-full tw:px-2 tw:flex-none tw:w-9/12 tw:max-xs:basis-full tw:max-xs:w-full">
                                        {stats?.gateway}
                                    </div>
                                </div>
                            </div>
                            <div class="tw:max-w-full tw:px-2 tw:flex-none tw:w-2/12 tw:max-xs:basis-full tw:max-xs:w-full"></div>
                        </div>
                    </div>
                </div>
            </div>
        </Fragment>
    )
}

export default WifiStats

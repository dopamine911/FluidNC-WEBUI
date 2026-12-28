/*
 connection.tsx - ESP3D WebUI area file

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
import type { FunctionalComponent, TargetedMouseEvent } from "preact"
import { useRef } from "preact/hooks"
import { useUiContext, useSettingsContext, useUiContextFn } from "../contexts"
import { Loading } from "../components/Controls"
import { AppLogo } from "../targets"
import { BoardIcon, DisconnectedIcon, LineIcon, NoConnectionIcon, WarningIcon } from "../components/Icons"
import { T } from "../components/Translations"
import { uiURL } from "../components/Helpers"
import { restartdelay } from "../targets"
import { ConnectionLost } from "./connectionLost"
import { HeldMachine } from "./heldMachine"

/*
 * Local const
 *
 */
const ConnectionContainer: FunctionalComponent = () => {
    const { connection } = useUiContext()
    const { connectionSettings } = useSettingsContext()
    const timerCtrl = useRef<HTMLSpanElement>(null)
    let contentIcon: any
    let contentSubtitle: any
    let contentTitle: string | undefined
    let contentAction: any
    let intervalTimer = 0

    if (connection.connectionState.page == "connectionlost" && !connection.connectionState.connected)
        return <ConnectionLost attempt={connection.connectionState.attempt ?? 1} />

    if (!connection.connectionState.connected || connection.connectionState.updating) {
        const refreshTimer = () => {
            if (intervalTimer > 0) {
                intervalTimer--
                if (timerCtrl.current) timerCtrl.current.innerHTML = intervalTimer.toString()
                setTimeout(refreshTimer, 1000)
            }
        }
        const onclick = (_e: TargetedMouseEvent<HTMLButtonElement>): void => {
            useUiContextFn.haptic()
            connection.setConnectionState({
                connected: false,
                page: "connecting",
            })
            // This page's own URL - /ui/<name>/ under FluidNC's /ui, else /
            window.location.href = uiURL("")
        }
        console.log("Rendering connection state:", connection.connectionState.page)
        switch (connection.connectionState.page) {
            //No connection
            case "error":
                useUiContextFn.beepError()
                contentTitle = T("S1") //"Connection error"
                contentIcon = <NoConnectionIcon style={{ width: "50px", height: "50px" }} />
                contentSubtitle = T("S5") //"Cannot connect with board"
                if (connection.connectionState.extraMsg) contentSubtitle += `: ${connection.connectionState.extraMsg}`
                document.title = `${
                    connectionSettings.current && connectionSettings.current.HostName
                        ? connectionSettings.current.HostName
                        : "ESP3D"
                }(${T("S22")})`
                contentAction = (
                    <button class="btn" onClick={onclick}>
                        {T("S8")}
                    </button>
                )
                break
            //Session timeout
            case "sessiontimeout":
                useUiContextFn.beepError()
                contentTitle = T("S1") //"Connection error"
                contentIcon = <WarningIcon style={{ width: "50px", height: "50px" }} />
                contentSubtitle = T("S173")
                document.title = `${
                    connectionSettings.current && connectionSettings.current.HostName
                        ? connectionSettings.current.HostName
                        : "ESP3D"
                }(${T("S9")})`
                contentAction = (
                    <button class="btn" onClick={onclick}>
                        {T("S11")}
                    </button>
                )
                break
            //Disconnected
            case "already connected":
                useUiContextFn.beep()
                contentTitle = T("S9")
                contentIcon = <DisconnectedIcon style={{ width: "50px", height: "50px" }} />
                contentSubtitle = T("S3")
                document.title = `${
                    connectionSettings.current && connectionSettings.current.HostName
                        ? connectionSettings.current.HostName
                        : "ESP3D"
                }(${T("S9")})`
                contentAction = (
                    <button class="btn" onClick={onclick}>
                        {T("S11")}
                    </button>
                )
                break
            //restart
            case "restart":
                intervalTimer = restartdelay
                setTimeout(refreshTimer, 1000)
                document.title = `${
                    connectionSettings.current && connectionSettings.current.HostName
                        ? connectionSettings.current.HostName
                        : "ESP3D"
                }(${T("S35")})`
                contentTitle = T("S35") //"restarting";
                contentIcon = (
                    <div class="inline-block px-5">
                        <Loading large />
                    </div>
                )
                contentSubtitle = (
                    <span>
                        {T("S60")}
                        <span ref={timerCtrl}>{restartdelay}</span>
                        {T("S119")}
                    </span>
                )
                contentAction = ""
                break
            default: //"Please wait..."
                if (connection.connectionState.updating) {
                    contentTitle = T("S35") //"restarting";
                    connection.setConnectionState({
                        connected: connection.connectionState.connected,
                        page: connection.connectionState.page,
                        updating: false,
                    })
                } else {
                    document.title = `${
                        connectionSettings.current && connectionSettings.current.HostName
                            ? connectionSettings.current.HostName
                            : "ESP3D"
                    }(${T("S2")})`
                    contentTitle = T("S2") //"Connecting";
                }
                contentIcon = (
                    <div class="inline-block px-5">
                        <Loading large />
                    </div>
                )
                contentSubtitle = T("S60")
                contentAction = connection.connectionState.page == "connecting" ? <HeldMachine /> : ""
        }
        return (
            <div class="h-screen text-center text-base-content/50 bg-base-200 rounded py-16 px-8">
                <div class="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-primary">
                    <div class="mb-4">
                        <div class="block mx-auto">
                            <AppLogo />
                            <LineIcon style={{ width: "50px", height: "50px" }} class="mobile:hidden" />
                            {contentIcon}
                            <LineIcon style={{ width: "50px", height: "50px" }} class="mobile:hidden" />
                            <BoardIcon style={{ width: "50px", height: "50px" }} />
                        </div>
                    </div>
                    <div class="my-2 mx-auto text-xl font-medium">{contentTitle}</div>
                    <div class="my-2 mx-auto">{contentSubtitle}</div>
                    <div class="mt-4">{contentAction}</div>
                </div>
            </div>
        )
    }

    return null
}

export { ConnectionContainer }

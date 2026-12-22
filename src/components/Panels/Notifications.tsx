/*
 Notifications.js - ESP3D WebUI component file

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

import type { TargetedEvent } from "preact"
import type { FunctionalComponent } from "preact"
import { useEffect, useRef, useState } from "preact/hooks"
import { T } from "../Translations"
import { panelClass, panelHeaderClass, panelTitleClass, panelControlsClass } from "./classes"
import { outputClass } from "./Terminal"
import { MessageSquare, AlertCircle, CheckCircle, Circle, PauseCircle, Eye } from "preact-feather"
import { FullScreenButton, CloseButton, ContainerHelper } from "../Controls"
import { useUiContext, useUiContextFn, useToastsContext } from "../../contexts"
import type { Notification } from "../../contexts/ToastsContext"
import { Menu as PanelMenu } from "./"

/*
 * Local const
 *
 */
const NotificationsPanel: FunctionalComponent = () => {
    const { uisettings } = useUiContext()
    const { notifications } = useToastsContext()
    if (notifications.isAutoScroll.current == undefined)
        notifications.isAutoScroll.current = uisettings.getValue("notifautoscroll")
    const [isAutoScroll, setIsAutoScroll] = useState<boolean>(notifications.isAutoScroll.current)
    const [isAutoScrollPaused, setIsAutoScrollPaused] = useState<boolean>(false)
    let lastPos: number = 0
    const messagesEndRef = useRef<HTMLDivElement | null>(null)
    const notificationsOutput = useRef<HTMLDivElement | null>(null)
    const id = "notificationsPanel"

    const scrollToBottom = () => {
        if (notifications.isAutoScroll.current && !notifications.isAutoScrollPaused.current) {
            notificationsOutput.current!.scrollTop = notificationsOutput.current!.scrollHeight
        }
    }

    const clearNotificationList = (): void => {
        useUiContextFn.haptic()
        notifications.clear()
    }
    const toggleAutoScroll = (): void => {
        useUiContextFn.haptic()
        if (!isAutoScrollPaused) {
            notifications.isAutoScroll.current = !isAutoScroll
            setIsAutoScroll(!isAutoScroll)
        }
        notifications.isAutoScrollPaused.current = false
        setIsAutoScrollPaused(false)
        scrollToBottom()
    }

    const menu = [
        {
            label: T("S77"),
            displayToggle: () => (
                <span class="tw:align-middle tw:mt-1">
                    {isAutoScroll ? (
                        isAutoScrollPaused ? (
                            <PauseCircle style={{ width: "0.8rem", height: "0.8rem" }} />
                        ) : (
                            <CheckCircle style={{ width: "0.8rem", height: "0.8rem" }} />
                        )
                    ) : (
                        <Circle style={{ width: "0.8rem", height: "0.8rem" }} />
                    )}
                </span>
            ),
            onClick: toggleAutoScroll,
        },
        { divider: true },
        {
            label: T("S79"),
            onClick: clearNotificationList,
            icon: <span aria-hidden="true">✕</span>,
        },
    ]

    useEffect(() => {
        scrollToBottom()
    }, [notifications.list])

    console.log("Notifications panel")

    return (
        <div class={`${panelClass} panel-dashboard`} id={id}>
            <ContainerHelper id={id} />
            <div class={panelHeaderClass}>
                <span class={panelTitleClass}>
                    <MessageSquare />
                    <strong class="tw:truncate">{T("notification")}</strong>
                </span>
                <span class={panelControlsClass}>
                    <span class="tw:h-full">
                        <PanelMenu items={menu} />
                        <FullScreenButton elementId={id} />
                        <CloseButton elementId={id} hideOnFullScreen={true} />
                    </span>
                </span>
            </div>
            <div class="tw:m-1" />
            <div
                ref={notificationsOutput}
                class={outputClass}
                onScroll={(e: TargetedEvent<HTMLDivElement, UIEvent>) => {
                    const el = e.currentTarget
                    if (lastPos > el.scrollTop && notifications.isAutoScroll.current) {
                        notifications.isAutoScrollPaused.current = true
                        setIsAutoScrollPaused(true)
                    }
                    if (
                        notifications.isAutoScrollPaused.current &&
                        Math.abs(el.scrollTop + el.offsetHeight - el.scrollHeight) < 5
                    ) {
                        notifications.isAutoScrollPaused.current = false
                        setIsAutoScrollPaused(false)
                    }
                    lastPos = el.scrollTop
                }}>
                {notifications.list &&
                    notifications.list.map((line: Notification) => {
                        let icon: any = ""
                        let classText = "tw:text-primary"
                        switch (line.type) {
                            case "error":
                                icon = <AlertCircle style={{ width: "1rem", height: "1rem" }} />
                                classText = "tw:text-error"
                                break
                            case "notification":
                                icon = <MessageSquare style={{ width: "1rem", height: "1rem" }} />
                                break
                            case "success":
                                icon = <CheckCircle style={{ width: "1rem", height: "1rem" }} />
                                classText = "tw:text-success"
                                break
                            case "warning":
                                icon = <Eye style={{ width: "1rem", height: "1rem" }} />
                                classText = "tw:text-warning"
                                break
                            default:
                                break
                        }

                        return (
                            <div
                                key={line.id}
                                class={`${classText} tw:cursor-pointer tw:px-1 tw:pt-1 tw:hover:bg-base-200 tw:[&_label]:align-top tw:[&_label]:ml-[5px]`}>
                                {icon}
                                <label class="tw:m-1">{line.time}</label>
                                <label>{line.content}</label>
                            </div>
                        )
                    })}
                <div ref={messagesEndRef} />
            </div>
        </div>
    )
}

const NotificationsPanelElement = {
    id: "notificationsPanel",
    content: <NotificationsPanel />,
    name: "notification",
    icon: "MessageSquare",
    show: "shownotificationspanel",
    onstart: "opennotificationsonstart",
    settingid: "notification",
}

export { NotificationsPanel, NotificationsPanelElement }

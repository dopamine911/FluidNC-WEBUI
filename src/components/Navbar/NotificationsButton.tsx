/*
 NotificationsButton.tsx - bell in the top bar (#57): counts the messages that were not seen yet and lists all
 of them, newest first. Every toast is also in this list (ToastsContext), and every alarm and error raises one.
*/
import type { FunctionalComponent } from "preact"
import { useEffect, useState } from "preact/hooks"
import { AlertIcon, CheckedIcon, MessageIcon, NotificationsIcon, WarningIcon } from "../Icons"
import { useToastsContext, useUiContextFn } from "../../contexts"
import type { ToastType } from "../../contexts/ToastsContext"
import { T } from "../Translations"

const listId = "notificationsList"
const iconSize = "1rem" as any

const looks: Record<ToastType, { icon: typeof NotificationsIcon; colour: string }> = {
    error: { icon: AlertIcon, colour: "text-error" },
    warning: { icon: WarningIcon, colour: "text-warning" },
    success: { icon: CheckedIcon, colour: "text-success" },
    notification: { icon: MessageIcon, colour: "text-primary" },
}

// of "14:22:08"; the seconds are in the tooltip
const hoursAndMinutes = 5

const NotificationsButton: FunctionalComponent<{ class: string }> = ({ class: buttonClass }) => {
    const { notifications } = useToastsContext()
    const { list, unread, hasUnreadError, markRead, clear } = notifications
    const [isOpen, setIsOpen] = useState(false)
    const [top, setTop] = useState(0)

    // Below the top bar, the job strip and the alarm banner, also when they come or go while the list is open:
    // on phones the banner has the only Unlock button
    useEffect(() => {
        const menu = document.getElementById("menu")
        if (!menu) return
        const observer = new ResizeObserver(() => setTop(menu.getBoundingClientRect().bottom + 2))
        observer.observe(menu)
        return () => observer.disconnect()
    }, [])

    // also for what arrives while the list is open
    useEffect(() => {
        if (isOpen && unread > 0) markRead()
    }, [isOpen, unread, markRead])

    const label = T("notification")
    return (
        <div class="relative">
            <button
                type="button"
                class={buttonClass}
                title={label}
                aria-label={unread > 0 ? `${label} (${unread})` : label}
                // the browser opens and closes the list, also on Escape or a click elsewhere
                popovertarget={listId}
                onClick={() => useUiContextFn.haptic()}>
                <NotificationsIcon />
            </button>
            {unread > 0 && (
                <span
                    data-unread
                    class={`badge badge-sm absolute -top-0.5 -right-0.5 px-1 font-bold tabular-nums pointer-events-none ${hasUnreadError ? "badge-error" : "badge-info"}`}>
                    {unread > 99 ? "99+" : unread}
                </span>
            )}
            <div
                id={listId}
                popover="auto"
                role="region"
                aria-label={label}
                // hidden: a browser without popovers would always show it
                class="hidden open:block inset-auto right-1 m-0 p-0 w-96 max-w-[calc(100vw-0.5rem)] bg-base-100 text-base-content border border-base-300 rounded-box shadow-sm"
                style={{ top: `${top}px` }}
                onToggle={(e) => setIsOpen(e.newState == "open")}>
                <div class="flex items-center justify-between px-3 py-2 border-b border-base-300">
                    <strong>{label}</strong>
                    <button
                        type="button"
                        class="btn btn-sm btn-ghost"
                        disabled={list.length == 0}
                        onClick={() => {
                            useUiContextFn.haptic()
                            clear()
                        }}>
                        {T("S287")}
                    </button>
                </div>
                <ul class="list-none m-0 p-0 max-h-[50vh] overflow-y-auto">
                    {list.length == 0 && <li class="px-3 py-4 text-center opacity-70">{T("S288")}</li>}
                    {isOpen &&
                        [...list].reverse().map(({ id, type, time, content }) => {
                            const { icon: Icon, colour } = looks[type] ?? looks.notification
                            return (
                                <li key={id} class="flex items-start gap-2 px-3 py-2 text-sm">
                                    <Icon class={`shrink-0 mt-0.5 ${colour}`} size={iconSize} />
                                    <span class="flex-1 min-w-0 wrap-anywhere">
                                        {typeof content == "string" ? T(content) : content}
                                    </span>
                                    <span class="shrink-0 text-xs tabular-nums opacity-60 mt-0.5" title={time}>
                                        {time.slice(0, hoursAndMinutes)}
                                    </span>
                                </li>
                            )
                        })}
                </ul>
            </div>
        </div>
    )
}

export { NotificationsButton }

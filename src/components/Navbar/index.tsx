/*
 Navbar - top bar and sidebar of the app shell (#46)

 Copyright (c) 2021 Luc Lebosse. All rights reserved.
 Original code inspiration : 2021 Alexandre Aussourd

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

 TopBar: menu button, logo (→ About), Upload and run (#55), the target's safety buttons (QuickButtonsBar,
 #47), machine state, notifications (#57), theme, fullscreen, log out; shown on every page. What does not fit
 a narrower bar is at the bottom of the sidebar: fullscreen, and on phones the theme and log out. The widths with @
 are the bar's own, not the window's: the docked sidebar takes a part of the window. On phones (below sm) the state
 stands next to the logo and Quick Stop in the corner, where it is found without looking.
 Sidebar: Dashboard, Files, Terminal, Settings and the extra pages, with icons and labels; on large screens it can be
 narrowed to icons only (labels then show as tooltips). The drawer itself is in src/areas/menu.tsx.
 Dock: the same four pages at the bottom of phones and tablets, and Menu for the sidebar (#59).
*/
import type { ComponentChildren } from "preact"
import { useState, useEffect } from "preact/hooks"
import { iconsFeather } from "../Images"
import { iconsTarget, AppLogo, useTargetContext, QuickButtonsBar } from "../../targets"
import { Link } from "../Router"
import { T } from "../Translations"
import { useSettingsContext, useUiContext, useModalsContext, useUiContextFn } from "../../contexts"
import { useWebSocketService } from "../../hooks/useWebSocketService"
import { useHttpQueue } from "../../hooks"
import { espHttpURL, isDarkPage, stateBadgeClass, toggleThemeOverride } from "../Helpers"
import { showConfirmationModal } from "../Modal"
import { UploadAndRun } from "./UploadAndRun"
import { NotificationsButton } from "./NotificationsButton"
import {
    DarkThemeIcon,
    DashboardIcon,
    ExitFullScreenIcon,
    FilesIcon,
    FullScreenIcon,
    LightThemeIcon,
    LogOutIcon,
    MenuIcon,
    NarrowIcon,
    SettingsIcon,
    TerminalIcon,
    WidenIcon,
} from "../Icons"

interface NavLinkItem {
    label: string
    icon: ComponentChildren
    href: string
    id?: string
}

// Utility to detect iOS/iPadOS (no Fullscreen API for pages there)
function isIOS(): boolean {
    return (
        /iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.userAgent.includes("Macintosh") && "ontouchend" in document)
    )
}

// The extra contents whose target is a page, as sidebar links
const useExtraPageLinks = (): NavLinkItem[] => {
    const { uisettings } = useUiContext()
    if (!uisettings.current || !uisettings.getValue("showextracontents")) return []
    const iconsList: Record<string, any> = { ...iconsTarget, ...iconsFeather }
    const links: NavLinkItem[] = []
    for (const curr of uisettings.getValue("extracontents") as any[]) {
        const item = curr.value.reduce((acc: any, current: any) => {
            acc[current.name] = current.initial
            return acc
        }, {})
        if (item.target == "page")
            links.push({
                label: item.name,
                icon: iconsList[item.icon] ?? "",
                href: `/extrapage/${curr.id}`,
                id: curr.id,
            })
    }
    return links
}

// Light/dark switch (#48): changes the page at once and keeps the choice in this browser
// (Helpers/theme.ts); the icon shows what a click switches to
const ThemeSwitch = ({ class: extraClass = "" }: { class?: string }) => {
    const [dark, setDark] = useState(isDarkPage())
    useEffect(() => {
        // System theme follows the OS while the page is open; "themechange" keeps the top bar's and the
        // sidebar's switch in step
        const query = window.matchMedia("(prefers-color-scheme: dark)")
        const onChange = () => setDark(isDarkPage())
        query.addEventListener("change", onChange)
        window.addEventListener("themechange", onChange)
        return () => {
            query.removeEventListener("change", onChange)
            window.removeEventListener("themechange", onChange)
        }
    }, [])
    const label = T(dark ? "S227" : "S228")
    return (
        <button
            type="button"
            class={`${iconButtonClass} ${extraClass}`}
            title={label}
            aria-label={label}
            onClick={() => {
                useUiContextFn.haptic()
                toggleThemeOverride()
            }}>
            {dark ? <LightThemeIcon /> : <DarkThemeIcon />}
        </button>
    )
}

const FullscreenSwitch = ({ class: extraClass = "" }: { class?: string }) => {
    const [isFullscreen, setIsFullscreen] = useState(!!document.fullscreenElement)
    useEffect(() => {
        const onChange = () => setIsFullscreen(!!document.fullscreenElement)
        document.addEventListener("fullscreenchange", onChange)
        return () => document.removeEventListener("fullscreenchange", onChange)
    }, [])
    if (isIOS()) return null
    const toggle = () => {
        useUiContextFn.haptic()
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen().catch((err) => {
                console.log(`Error attempting to enable fullscreen: ${err.message}`)
            })
        } else {
            document.exitFullscreen()
        }
    }
    const label = T(isFullscreen ? "S230" : "S229")
    return (
        <button
            type="button"
            class={`${iconButtonClass} ${extraClass}`}
            onClick={toggle}
            aria-label={label}
            title={label}>
            {isFullscreen ? <ExitFullScreenIcon /> : <FullScreenIcon />}
        </button>
    )
}

// ghost button with an icon and a label
const barButtonClass = "btn btn-ghost sm:px-3 gap-2"
// icon-only ghost button; on phones 44 px for a finger, less below 380 px so the bar fits 320 px
const iconButtonClass = "btn btn-ghost btn-square max-sm:size-11 max-[379px]:size-9"

// onOpen: the question is about to open. The sidebar closes then: open over the page it would cover Quick Stop
const LogOutButton = ({ class: extraClass = "", onOpen }: { class?: string; onOpen?: () => void }) => {
    const { connectionSettings } = useSettingsContext()
    const { modals } = useModalsContext()
    const { createNewRequest } = useHttpQueue()
    const webSocketService = useWebSocketService()
    if (connectionSettings.current.Authentication == "Disabled") return null

    const disconnectNow = () => {
        const formData = new FormData()
        formData.append("DISCONNECT", "YES")
        createNewRequest(
            espHttpURL("login"),
            { method: "POST", id: "login", body: formData },
            {
                onSuccess: (_result: string) => webSocketService.disconnect("sessiontimeout"),
                onFail: (_error: string) => webSocketService.disconnect("sessiontimeout"),
            }
        )
    }

    const onDisconnect = () => {
        useUiContextFn.haptic()
        onOpen?.()
        showConfirmationModal({
            modals,
            title: T("S26"),
            content: T("S152"),
            button1: { cb: disconnectNow, text: T("S27") },
            button2: { text: T("S28") },
        })
    }

    return (
        <button type="button" class={`${iconButtonClass} ${extraClass}`} title={T("S151")} onClick={onDisconnect}>
            <LogOutIcon />
            <span class="sr-only">{T("S151")}</span>
        </button>
    )
}

interface TopBarProps {
    // widens or narrows the docked sidebar; undefined where it cannot
    onMenu: (() => void) | undefined
}

const TopBar = ({ onMenu }: TopBarProps) => {
    const { status } = useTargetContext() as unknown as { status: { state?: string } }

    useEffect(() => {
        // a phone keyboard resizes the visual viewport; scroll back so the bar does not leave the screen
        const onViewportResize = () => window.scrollTo(0, 0)
        window.visualViewport?.addEventListener("resize", onViewportResize)
        return () => window.visualViewport?.removeEventListener("resize", onViewportResize)
    }, [])

    return (
        // Below 380 px: smaller buttons, below 360 px no state badge (the button colours and the alarm banner still show
        // the state), so the bar fits a 320 px screen
        <header class="@container navbar min-h-12 gap-0.5 xs:gap-1 px-1 xs:px-2 py-0 bg-base-200 border-b border-base-300">
            <div class="navbar-start w-auto shrink-0 gap-0.5 xs:gap-1">
                {onMenu && (
                    <button type="button" class={iconButtonClass} aria-label={T("S226")} onClick={onMenu}>
                        <MenuIcon />
                    </button>
                )}
                <Link
                    className="flex items-center px-1 no-underline [&_svg]:h-6 xs:[&_svg]:h-[30px]"
                    href="/about"
                    onClick={() => useUiContextFn.haptic()}>
                    <AppLogo bgcolor="var(--color-base-200)" />
                </Link>
            </div>
            <div class="navbar-end gap-0.5 xs:gap-1 w-auto min-w-0 grow">
                {/* where there is no room for it, the Files page can do the same */}
                <UploadAndRun class={`${barButtonClass} hidden @min-[1070px]:inline-flex`} />
                <QuickButtonsBar />
                {/* the state gives way, not the buttons: a long word would push Quick Stop off the screen */}
                {status?.state && (
                    <span
                        class={`badge badge-sm sm:badge-md font-semibold shrink min-w-0 max-[359px]:hidden max-sm:order-first max-sm:me-auto ${stateBadgeClass(status.state)}`}>
                        <span class="truncate">{T(status.state)}</span>
                    </span>
                )}
                <div class="max-sm:-order-1">
                    <NotificationsButton class={iconButtonClass} />
                </div>
                {/* below these widths they are in the sidebar, so the bar fits a 320 px screen */}
                <ThemeSwitch class="hidden sm:inline-flex" />
                <FullscreenSwitch class="hidden @min-[940px]:inline-flex" />
                <LogOutButton class="hidden sm:inline-flex" />
            </div>
        </header>
    )
}

interface SidebarProps {
    onNavigate: () => void
    // undefined where the width cannot be changed
    onToggleWidth: (() => void) | undefined
}

// the pages every WebUI has; without a target firmware only the settings
const usePageLinks = (): NavLinkItem[] => {
    const { connectionSettings } = useSettingsContext()
    const settings = { label: T("S14"), icon: <SettingsIcon />, href: "/settings", id: "settingsLink" }
    if (connectionSettings.current.FWTarget == 0) return [settings]
    return [
        { label: T("S13"), icon: <DashboardIcon />, href: "/dashboard", id: "dashboardLink" },
        { label: T("S65"), icon: <FilesIcon />, href: "/files", id: "filesLink" },
        { label: T("S75"), icon: <TerminalIcon />, href: "/terminal", id: "terminalLink" },
        settings,
    ]
}

// one sidebar link; "active" is a hook: li .active (src/style/tailwind.css) colours the current page.
// Icons-only mode names the link in a native title tooltip: daisyUI's tooltip under the is-drawer-close
// variant would add about 8 KB of CSS.
const navLinkClass =
    "btn btn-ghost w-full justify-start gap-3 px-3 no-underline font-normal is-drawer-close:justify-center is-drawer-close:px-0"

const Sidebar = ({ onNavigate, onToggleWidth }: SidebarProps) => {
    const links = usePageLinks()
    const extraPages = useExtraPageLinks()
    const renderLink = ({ label, icon, href, id }: NavLinkItem) => (
        <li key={href}>
            <Link
                id={id}
                className={navLinkClass}
                activeClassName="active btn-active"
                title={label}
                href={href}
                onClick={() => {
                    useUiContextFn.haptic()
                    onNavigate()
                }}>
                {icon}
                <span class="truncate is-drawer-close:hidden">{label}</span>
            </Link>
        </li>
    )
    return (
        <aside
            id="sidebar"
            class="flex flex-col min-h-full bg-base-200 border-e border-base-300 w-52 is-drawer-close:w-16">
            <ul class="list-none m-0 flex flex-col gap-1 p-2 grow">
                {links.map(renderLink)}
                {extraPages.length > 0 && (
                    <li class="mt-3 mb-1 px-3 text-xs font-semibold opacity-60 is-drawer-close:hidden">{T("S155")}</li>
                )}
                {extraPages.length > 0 && <li class="hidden is-drawer-close:block border-t border-base-300 my-1" />}
                {extraPages.map(renderLink)}
            </ul>
            {/* what the top bar has no room for; from 1170 px it has 940 px inside, next to the wide sidebar */}
            <div
                class={`flex justify-center gap-1 p-2 border-t border-base-300 ${isIOS() ? "sm:hidden" : "min-[1170px]:hidden"}`}>
                <ThemeSwitch class="sm:hidden" />
                <FullscreenSwitch />
                <LogOutButton class="sm:hidden" onOpen={onNavigate} />
            </div>
            {onToggleWidth && (
                <div class="p-2 border-t border-base-300">
                    <button
                        type="button"
                        class={navLinkClass}
                        title={T("S231")}
                        aria-label={T("S231")}
                        onClick={onToggleWidth}>
                        <WidenIcon class="hidden is-drawer-close:block" />
                        <NarrowIcon class="is-drawer-close:hidden" />
                    </button>
                </div>
            )}
        </aside>
    )
}

interface DockProps {
    isMenuOpen: boolean
    onMenu: () => void
}

const Dock = ({ isMenuOpen, onMenu }: DockProps) => (
    // relative: a row of the page's column instead of over it, so nothing on the page ends up behind it.
    // z-index as the top bar: extension frames lie over the page and scroll under both
    <nav id="dock" aria-label={T("S226")} class="dock relative shrink-0 z-[10000] bg-base-200 border-base-300">
        {usePageLinks().map(({ label, icon, href }) => (
            <Link
                key={href}
                className="text-base-content no-underline"
                activeClassName="dock-active text-primary!"
                href={href}
                onClick={() => useUiContextFn.haptic()}>
                {icon}
                <span class="dock-label">{label}</span>
            </Link>
        ))}
        <button
            type="button"
            aria-expanded={isMenuOpen}
            aria-controls="sidebar"
            onClick={() => {
                useUiContextFn.haptic()
                onMenu()
            }}>
            <MenuIcon />
            <span class="dock-label">{T("S226")}</span>
        </button>
    </nav>
)

export { TopBar, Sidebar, Dock }

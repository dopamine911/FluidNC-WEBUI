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

 TopBar: logo (→ About), machine state, Upload and run (#55), the target's safety buttons (QuickButtonsBar, #47)
 around notifications (#57), theme and log out; shown on every page. Quick Stop is in the corner, where it is found
 without looking. On phones the theme and log out are at the bottom of the sidebar, where full screen is on every
 screen. The widths with @ are the bar's own, not the window's: the docked sidebar takes a part of the window.
 Sidebar: Dashboard, Files, Terminal, Settings and the extra pages, with icons and labels; on large screens it can be
 narrowed to icons only (labels then show as tooltips). The drawer itself is in src/areas/menu.tsx.
 Dock: the same four pages at the bottom of phones and tablets, and Menu for the sidebar (#59).
*/
import type { ComponentChildren } from "preact"
import { useState, useEffect } from "preact/hooks"
import { iconsFeather } from "../Images"
import { iconsTarget, AppLogo, Name, useTargetContext, QuickButtonsBar } from "../../targets"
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

// icon-only ghost button; on phones 44 px for a finger, less below 380 px so the bar fits 320 px
const iconButtonClass = "btn btn-ghost btn-square max-sm:size-11 max-[379px]:size-9 [&>svg]:size-5"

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

const TopBar = () => {
    const { status } = useTargetContext() as unknown as { status: { state?: string } }
    // the logo has no text of its own
    const aboutLabel = T("S12").replace("%s", Name)

    useEffect(() => {
        // a phone keyboard resizes the visual viewport; scroll back so the bar does not leave the screen
        const onViewportResize = () => window.scrollTo(0, 0)
        window.visualViewport?.addEventListener("resize", onViewportResize)
        return () => window.visualViewport?.removeEventListener("resize", onViewportResize)
    }, [])

    return (
        // Below 380 px: smaller buttons, below 360 px no state badge (the button colours and the alarm banner still show
        // the state), so the bar fits a 320 px screen
        <header class="@container navbar min-h-14 gap-1 px-1 xs:px-2 py-0 bg-base-200 border-b border-base-300">
            {/* the state gives way, not the buttons: a long word would push Quick Stop off the screen */}
            <div class="flex items-center gap-1 xs:gap-2 shrink min-w-0">
                <Link
                    className="flex shrink-0 items-center px-1 no-underline [&_svg]:h-6 xs:[&_svg]:h-[30px]"
                    href="/about"
                    title={aboutLabel}
                    aria-label={aboutLabel}
                    onClick={() => useUiContextFn.haptic()}>
                    <AppLogo bgcolor="var(--color-base-200)" />
                </Link>
                {status?.state && (
                    <span
                        class={`badge badge-sm xs:badge-md sm:badge-lg font-bold shrink min-w-0 max-[359px]:hidden ${stateBadgeClass(status.state)}`}>
                        <span class="truncate">{T(status.state)}</span>
                    </span>
                )}
            </div>
            <div class="flex flex-1 shrink-0 items-center justify-end gap-0.5 xs:gap-1">
                {/* where there is no room for it, the Files page can do the same */}
                <UploadAndRun class="btn btn-ghost gap-2 px-3 hidden @min-[1000px]:inline-flex [&>svg]:size-[1.125rem]" />
                <QuickButtonsBar>
                    <NotificationsButton class={iconButtonClass} />
                    {/* below this width in the sidebar, so the bar fits a 320 px screen */}
                    <ThemeSwitch class="hidden sm:inline-flex" />
                    <LogOutButton class="hidden sm:inline-flex" />
                </QuickButtonsBar>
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
    "btn btn-ghost w-full justify-start gap-3 px-3 no-underline font-normal is-drawer-close:justify-center is-drawer-close:px-0 [&>svg]:size-5"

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
            {/* full screen, and what the top bar has no room for */}
            <div class={`flex justify-center gap-1 p-2 border-t border-base-300 ${isIOS() ? "sm:hidden" : ""}`}>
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
                className="text-base-content no-underline [&>svg]:size-5"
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

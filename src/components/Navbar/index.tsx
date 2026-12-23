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
 a narrower bar is at the bottom of the sidebar: fullscreen, and on phones the theme. The widths with @ are the
 bar's own, not the window's: the docked sidebar takes a part of the window.
 Sidebar: Dashboard, Files, Terminal, Settings and the extra pages, with icons and labels; on large screens it can be
 narrowed to icons only (labels then show as tooltips). The drawer itself is in src/areas/menu.tsx.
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
    HardDrive,
    Server,
    Settings,
    LogOut,
    Maximize,
    Minimize,
    Menu as MenuIcon,
    ChevronsLeft,
    ChevronsRight,
    Sun,
    Moon,
    Terminal,
} from "preact-feather"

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
            class={`btn btn-ghost btn-square btn-sm xs:btn-md ${extraClass}`}
            title={label}
            aria-label={label}
            onClick={() => {
                useUiContextFn.haptic()
                toggleThemeOverride()
                window.dispatchEvent(new Event("themechange"))
            }}>
            {dark ? <Sun /> : <Moon />}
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
            {isFullscreen ? <Minimize /> : <Maximize />}
        </button>
    )
}

// ghost button with an icon; small below 481 px (xs) so the bar fits 320 px, label from 601 px (sm)
const barButtonClass = "btn btn-ghost btn-square btn-sm xs:btn-md sm:w-auto sm:px-3 gap-2"
// icon-only ghost button, small below 481 px
const iconButtonClass = "btn btn-ghost btn-square btn-sm xs:btn-md"

interface TopBarProps {
    onMenu: () => void
}

const TopBar = ({ onMenu }: TopBarProps) => {
    const { connectionSettings } = useSettingsContext()
    const { modals } = useModalsContext()
    const { createNewRequest } = useHttpQueue()
    const webSocketService = useWebSocketService()
    const { status } = useTargetContext() as unknown as { status: { state?: string } }

    useEffect(() => {
        // a phone keyboard resizes the visual viewport; scroll back so the bar does not leave the screen
        const onViewportResize = () => window.scrollTo(0, 0)
        window.visualViewport?.addEventListener("resize", onViewportResize)
        return () => window.visualViewport?.removeEventListener("resize", onViewportResize)
    }, [])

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
        showConfirmationModal({
            modals,
            title: T("S26"),
            content: T("S152"),
            button1: { cb: disconnectNow, text: T("S27") },
            button2: { text: T("S28") },
        })
    }

    return (
        // Below 481 px (xs): smaller buttons and logo, tighter gaps, no state badge (the button colours and
        // the alarm banner still show the state), so the bar fits a 320 px screen
        <header class="@container navbar min-h-12 gap-0.5 xs:gap-1 px-1 xs:px-2 py-0 bg-base-200 border-b border-base-300">
            <div class="navbar-start w-auto gap-0.5 xs:gap-1">
                <button type="button" class={iconButtonClass} aria-label={T("S226")} onClick={onMenu}>
                    <MenuIcon />
                </button>
                <Link
                    className="flex items-center px-1 no-underline [&_svg]:h-6 xs:[&_svg]:h-[30px]"
                    href="/about"
                    onClick={() => useUiContextFn.haptic()}>
                    <AppLogo bgcolor="var(--color-base-200)" />
                </Link>
            </div>
            <div class="navbar-end gap-0.5 xs:gap-1 w-auto grow">
                {/* where there is no room for it, the Files page can do the same */}
                <UploadAndRun class={`${barButtonClass} hidden @min-[1070px]:inline-flex`} />
                <QuickButtonsBar />
                {status?.state && (
                    <span
                        class={`badge badge-sm sm:badge-md font-semibold hidden xs:inline-flex ${stateBadgeClass(status.state)}`}>
                        {T(status.state)}
                    </span>
                )}
                <NotificationsButton class={iconButtonClass} />
                {/* below these widths they are in the sidebar, so the bar fits a 320 px screen */}
                <ThemeSwitch class="hidden xs:inline-flex" />
                <FullscreenSwitch class="hidden @min-[940px]:inline-flex" />
                {connectionSettings.current.Authentication != "Disabled" && (
                    <button type="button" class={iconButtonClass} title={T("S151")} onClick={onDisconnect}>
                        <LogOut />
                        <span class="sr-only">{T("S151")}</span>
                    </button>
                )}
            </div>
        </header>
    )
}

interface SidebarProps {
    // large screen: the sidebar stays on the page and can be narrowed to icons
    docked: boolean
    onNavigate: () => void
    onToggleWidth: () => void
}

// one sidebar link; "active" is a hook: li .active (src/style/tailwind.css) colours the current page.
// Icons-only mode names the link in a native title tooltip: daisyUI's tooltip under the is-drawer-close
// variant would add about 8 KB of CSS.
const navLinkClass =
    "btn btn-ghost w-full justify-start gap-3 px-3 no-underline font-normal is-drawer-close:justify-center is-drawer-close:px-0"

const Sidebar = ({ docked, onNavigate, onToggleWidth }: SidebarProps) => {
    const { connectionSettings } = useSettingsContext()
    const extraPages = useExtraPageLinks()
    const links: NavLinkItem[] = [
        { label: T("S13"), icon: <Server />, href: "/dashboard", id: "dashboardLink" },
        { label: T("S65"), icon: <HardDrive />, href: "/files", id: "filesLink" },
        { label: T("S75"), icon: <Terminal />, href: "/terminal", id: "terminalLink" },
        { label: T("S14"), icon: <Settings />, href: "/settings", id: "settingsLink" },
    ]
    const renderLink = ({ label, icon, href, id }: NavLinkItem) => {
        if (connectionSettings.current.FWTarget == 0 && ["/dashboard", "/files", "/terminal"].includes(href))
            return null
        return (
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
    }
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
                class={`flex justify-center gap-1 p-2 border-t border-base-300 ${isIOS() ? "xs:hidden" : "min-[1170px]:hidden"}`}>
                <ThemeSwitch class="xs:hidden" />
                <FullscreenSwitch />
            </div>
            {docked && (
                <div class="p-2 border-t border-base-300">
                    <button
                        type="button"
                        class={navLinkClass}
                        title={T("S231")}
                        aria-label={T("S231")}
                        onClick={onToggleWidth}>
                        <ChevronsRight class="hidden is-drawer-close:block" />
                        <ChevronsLeft class="is-drawer-close:hidden" />
                    </button>
                </div>
            )}
        </aside>
    )
}

export { TopBar, Sidebar }

/*
TabNar.tsx - ESP3D WebUI Tabs bar file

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
*/
import type { VNode, TargetedMouseEvent } from "preact"
import { Fragment } from "preact"
import { useEffect, useRef, useState } from "preact/hooks"
import { Link } from "../Router"
import { T } from "../Translations"
import { variablesList, Target } from "../../targets"
import { useRouterContext, useSettingsContext, useUiContext, useUiContextFn } from "../../contexts"
import { sectionElementId, sectionTitle, shownSections } from "../../tabs/interface/sections"
import { ConfigFileIcon, FeaturesIcon, InterfaceIcon, MachineIcon, WifiIcon } from "../Icons"

interface NavItem {
    label: string
    icon: VNode<any>
    href: string
}

const defaultLinks: NavItem[] = [
    { label: "WiFi", icon: <WifiIcon />, href: "/settings/wifi" },
    { label: "S36", icon: <FeaturesIcon />, href: "/settings/features" },
    { label: "S17", icon: <InterfaceIcon />, href: "/settings/interface" },
    { label: Target as string, icon: <MachineIcon />, href: "/settings/machine" },
    // the name FluidNC users know it by; the editor shows the real one
    { label: "config.yaml", icon: <ConfigFileIcon />, href: "/settings/config" },
]

// Tabs above the section, or a list to its left when the Settings page (its @container) is wide enough. On phones only
// the open one shows its name
const barClass =
    "flex shrink-0 border-b border-base-300 @min-[940px]:flex-col @min-[940px]:w-52 @min-[940px]:gap-1 @min-[940px]:border-b-0 @min-[940px]:overflow-y-auto"
const itemClass =
    "flex flex-1 items-center justify-center gap-2 p-2 min-w-0 min-h-11 border-b-2 border-transparent text-base-content no-underline hover:bg-base-200 @max-[700px]:flex-col @max-[700px]:gap-0 @max-[700px]:text-xs @min-[940px]:flex-none @min-[940px]:justify-start @min-[940px]:gap-3 @min-[940px]:min-h-10 @min-[940px]:px-3 @min-[940px]:border-b-0 @min-[940px]:rounded-field [&>svg]:shrink-0 [&>svg]:size-[1.125rem]"
const activeItemClass = "is-current border-primary! text-primary! font-semibold @min-[940px]:bg-base-200"

const interfaceRoute = "/settings/interface"
// px; a section counts as reached a little before its card is at the top
const reachedDistance = 40

const listElement = () => document.getElementById("interface")

// The sections of the Interface settings, next to them when the bar is a list. A click scrolls to the section
const SectionList = () => {
    const { interfaceSettings } = useSettingsContext()
    const [current, setCurrent] = useState("")
    const sections = shownSections(interfaceSettings.current?.settings ?? {}).map(({ id }) => id)
    // the last sections cannot scroll to the top; the one that was clicked is still the one that is meant
    const isClicked = useRef(false)

    // until the first scroll
    const marked = sections.includes(current) ? current : sections[0]
    // as text: the array is a new one at every drawing
    const sectionNames = sections.join()
    useEffect(() => {
        const names = sectionNames.split(",")
        const onScroll = () => {
            const list = listElement()
            if (!list) return
            if (isClicked.current) {
                isClicked.current = false
                return
            }
            const isAtEnd = list.scrollTop + list.clientHeight >= list.scrollHeight - 1 && list.scrollTop > 0
            const reached = names.filter(
                (id) =>
                    (document.getElementById(sectionElementId(id))?.offsetTop ?? Infinity) <=
                    list.scrollTop + reachedDistance
            )
            setCurrent((isAtEnd ? names : reached).at(-1) ?? names[0] ?? "")
        }
        // scroll events do not bubble, and the list comes and goes with its tab
        const capture = (e: Event) => e.target == listElement() && onScroll()
        document.addEventListener("scroll", capture, true)
        return () => document.removeEventListener("scroll", capture, true)
    }, [sectionNames])

    return (
        <ul class="hidden @min-[940px]:block list-none m-0 ms-5 ps-2 border-s border-base-content/20">
            {sections.map((id) => (
                <li key={id}>
                    <button
                        type="button"
                        class={`btn btn-ghost btn-sm w-full justify-start px-2 ${id == marked ? "text-primary" : "font-normal"}`}
                        aria-current={id == marked ? "true" : undefined}
                        onClick={() => {
                            useUiContextFn.haptic()
                            const target = document.getElementById(sectionElementId(id))
                            isClicked.current = true
                            // not scrollIntoView: it would also scroll the page around the list
                            if (target) listElement()?.scrollTo({ top: target.offsetTop })
                            setCurrent(id)
                        }}>
                        <span class="truncate">{T(sectionTitle(id))}</span>
                    </button>
                </li>
            ))}
        </ul>
    )
}

const TabBar = () => {
    // drawn again when the route changes; the route itself is only the page ("/settings") for the outer Router
    useRouterContext()
    const isInterface = window.location.hash.slice(1).toLowerCase() == interfaceRoute
    const { connectionSettings } = useSettingsContext()
    const { uisettings } = useUiContext()

    return (
        <div role="tablist" class={barClass}>
            {/* the title above the list; in the tab itself when the tabs are above it (Settings/index.tsx) */}
            <h1 class="hidden @min-[940px]:block m-0 ps-1 pb-2 text-xl font-semibold">{T("S14")}</h1>
            {defaultLinks &&
                defaultLinks.map(({ label, icon, href }) => {
                    if (href == "/settings/machine" && !uisettings.getValue("showmachinesettings")) return
                    if ((variablesList as any).hideFeatures && href == "/settings/features") return
                    return (
                        <Fragment key={label}>
                            <Link
                                role="tab"
                                className={
                                    connectionSettings.current.FWTarget == 0 && href == "/settings/machine"
                                        ? "hidden"
                                        : itemClass
                                }
                                activeClassName={activeItemClass}
                                href={href}
                                // on phones only the open tab shows its name
                                title={T(label)}
                                aria-label={T(label)}
                                onClick={(_e: TargetedMouseEvent<HTMLAnchorElement>) => {
                                    useUiContextFn.haptic()
                                }}>
                                {icon}
                                <span class="max-w-full truncate @max-[480px]:not-in-[.is-current]:hidden">
                                    {T(label)}
                                </span>
                            </Link>
                            {href == interfaceRoute && isInterface && <SectionList />}
                        </Fragment>
                    )
                })}
        </div>
    )
}

export { TabBar }

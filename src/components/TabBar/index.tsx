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
import { Link } from "../Router"
import { T } from "../Translations"
import { AppLogo, WebUILogo, variablesList, Target } from "../../targets"
import { useSettingsContext, useUiContext, useUiContextFn } from "../../contexts"
import { ConfigFileIcon, MachineIcon, WifiIcon } from "../Icons"

interface NavItem {
    label: string
    icon: VNode<any>
    href: string
}

const defaultLinks: NavItem[] = [
    {
        label: "Wifi",
        icon: <WifiIcon height="24px" />,
        href: "/settings/wifi",
    },
    {
        label: "S36",
        icon: <AppLogo height="24px" />,
        href: "/settings/features",
    },
    {
        label: "S17",
        icon: <WebUILogo height="24px" />,
        href: "/settings/interface",
    },
    { label: Target as string, icon: <MachineIcon />, href: "/settings/machine" },
    // the name FluidNC users know it by; the editor shows the real one
    { label: "config.yaml", icon: <ConfigFileIcon />, href: "/settings/config" },
]

// Tabs above the section (the names under the icons when it is narrow), or a list to its left when the Settings page (its @container) is wide enough
const barClass =
    "flex shrink-0 mb-2 border-b border-base-300 @min-[940px]:flex-col @min-[940px]:w-48 @min-[940px]:gap-1 @min-[940px]:mb-0 @min-[940px]:pt-2 @min-[940px]:pr-2 @min-[940px]:border-b-0 @min-[940px]:border-r"
const itemClass =
    "flex flex-1 items-center justify-center gap-2 p-2 min-w-0 border-b-2 border-transparent text-base-content no-underline hover:bg-base-200 @max-[700px]:flex-col @max-[700px]:gap-0 @max-[700px]:text-xs @min-[940px]:flex-none @min-[940px]:justify-start @min-[940px]:px-3 @min-[940px]:border-b-0 @min-[940px]:border-l-2 @min-[940px]:rounded-r-field"
const activeItemClass = "border-primary! text-primary! bg-base-200 font-semibold"

const TabBar = () => {
    const { connectionSettings } = useSettingsContext()
    const { uisettings } = useUiContext()

    return (
        <div role="tablist" class={barClass}>
            {defaultLinks &&
                defaultLinks.map(({ label, icon, href }) => {
                    if (href == "/settings/machine" && !uisettings.getValue("showmachinesettings")) return
                    if ((variablesList as any).hideFeatures && href == "/settings/features") return
                    return (
                        <Link
                            key={label}
                            role="tab"
                            className={
                                connectionSettings.current.FWTarget == 0 && href == "/settings/machine"
                                    ? "hidden"
                                    : itemClass
                            }
                            activeClassName={activeItemClass}
                            href={href}
                            onClick={(_e: TargetedMouseEvent<HTMLAnchorElement>) => {
                                useUiContextFn.haptic()
                            }}>
                            {icon}
                            <label class="max-w-full truncate mobile:hidden">{T(label)}</label>
                        </Link>
                    )
                })}
        </div>
    )
}

export { TabBar }

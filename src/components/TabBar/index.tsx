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
import { Tool, Wifi } from "preact-feather"

interface NavItem {
    label: string
    icon: VNode<any>
    href: string
}

const defaultLinks: NavItem[] = [
    {
        label: "Wifi",
        icon: <Wifi height="24px" />,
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
    { label: Target as string, icon: <Tool />, href: "/settings/machine" },
]

const TabBar = () => {
    const { connectionSettings } = useSettingsContext()
    const { uisettings } = useUiContext()

    return (
        // daisyUI tabs (#31): the tabs must be direct children of tw:tabs
        <div role="tablist" class="tw:tabs tw:tabs-border tw:mb-2">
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
                                    ? "tw:hidden"
                                    : "tw:tab tw:flex-1 tw:gap-2 tw:no-underline"
                            }
                            activeClassName="tw:tab-active"
                            href={href}
                            onClick={(_e: TargetedMouseEvent<HTMLAnchorElement>) => {
                                useUiContextFn.haptic()
                            }}>
                            {icon}
                            <label class="tw:mobile:hidden">{T(label)}</label>
                        </Link>
                    )
                })}
        </div>
    )
}

export { TabBar }

/*
 settings.js - ESP3D WebUI navigation page file

 Copyright (c) 2020 Luc Lebosse. All rights reserved.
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
import type { FunctionalComponent, JSX } from "preact"
import { Router } from "../../components/Router"
import { WifiTab } from "../../tabs/wifi"
import { FeaturesTab } from "../../tabs/features"
import { InterfaceTab } from "../../tabs/interface"
import { MachineTab } from "../../tabs/machine"
import { ConfigTab } from "../../tabs/config"
import { TabBar } from "../../components/TabBar"
import { mainRoutes } from "../../areas/main"
import type { RoutesMap } from "../../types/routes.types"

const routes: RoutesMap = {
    INTERFACE: {
        component: <InterfaceTab />,
        path: "/settings/interface",
    },
    WIFI: {
        component: <WifiTab />,
        path: "/settings/wifi",
    },
    FEATURES: {
        component: <FeaturesTab />,
        path: "/settings/features",
    },
    MACHINE: {
        component: <MachineTab />,
        path: "/settings/machine",
    },
    CONFIG: {
        component: <ConfigTab />,
        path: "/settings/config",
    },
}

const Settings: FunctionalComponent = (): JSX.Element => {
    return (
        // as high as #main without its footer, whatever the job strip and alarm banner leave of it (#91)
        <div id="settings" class="@container h-[calc(100%-0.5rem)] w-full mx-auto p-2 sm:p-3">
            {/* the sections on the left when the page is wide enough, above it otherwise (#58) */}
            <div class="flex flex-col gap-3 @min-[940px]:flex-row @min-[940px]:gap-5 h-full">
                <TabBar />
                {/* narrow: its parts are rows of this page, so that the title can go above the tabs (Settings/index.tsx) */}
                <div class="@max-[939px]:[display:contents] flex flex-col flex-1 min-h-0 min-w-0">
                    <Router routesList={routes} parentRoutes={mainRoutes} localDefault={"/settings/features"} />
                </div>
            </div>
        </div>
    )
}

export default Settings

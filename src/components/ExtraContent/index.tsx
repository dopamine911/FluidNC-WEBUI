/*
 extracontent.tsx - ESP3D WebUI navigation page file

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
import { Fragment } from "preact"
import { useEffect, useCallback, useState } from "preact/hooks"
import { elementsCache } from "../../areas/elementsCache"
import { ExtraContentItem } from "./extraContentItem"
import { eventBus } from "../../hooks/eventBus"
import { ButtonImg, FullScreenButton } from "../Controls"
import { T } from "../Translations"
import { PanelCard, isPanelCollapsed } from "../Panels/Card"
import { RefreshIcon } from "../Icons"
import { iconsFeather } from "../Images"
import { iconsTarget } from "../../targets"
import { useUiContextFn, useUiContext } from "../../contexts"

interface ExtraContentProps {
    id: string
    source: string
    refreshtime: number
    label: string
    type: "camera" | "image" | "extension" | "content"
    target: "panel" | "page"
    icon?: string
}

const ExtraContent = ({
    id,
    source: _source,
    refreshtime: _refreshtime,
    label,
    type: _type,
    target,
    icon,
}: ExtraContentProps) => {
    const [_isFullScreen, _setIsFullScreen] = useState(false)
    const { panels } = useUiContext()
    const extra_content_id = `extra_content_${id}`
    const target_id = `target_${id}`
    const iconsList = { ...iconsTarget, ...iconsFeather } as Record<string, any>
    console.log(`Extra Content ${id}`)

    const updateContentPosition = () => {
        // a collapsed panel has no body to place the content over (#49)
        if ((!useUiContextFn.panels.isVisible(id) || isPanelCollapsed(id)) && target == "panel") {
            return
        }
        const container = document.getElementById(target_id)
        if (container) {
            const { top, left, width, height } = container.getBoundingClientRect()
            // no size: another card is shown in full screen and this one is hidden behind it
            if (target == "panel" && (width == 0 || height == 0)) {
                eventBus.emit("updateState", { id: extra_content_id, isVisible: false, from: "extraContent(hidden)" })
                return
            }
            eventBus.emit("updateState", {
                id: extra_content_id,
                position: { top, left, width, height },
                isVisible: true,
                from: "extraContent(position)",
            })
        } else {
            console.error(`Element ${target_id} doesn't exist`)
        }
    }

    const handleScrollAndResize = useCallback(() => {
        requestAnimationFrame(updateContentPosition)
    }, [])

    useEffect(() => {
        if (useUiContextFn.panels.isVisible(id)) {
            const main = document.getElementById("main")
            if (main) main.removeEventListener("scroll", handleScrollAndResize)
            window.removeEventListener("resize", handleScrollAndResize)
            if (main) main.addEventListener("scroll", handleScrollAndResize)
            window.addEventListener("resize", handleScrollAndResize)
            updateContentPosition()
        }
    }, [panels.updateTrigger])

    useEffect(() => {
        if (useUiContextFn.panels.isVisible(id)) {
            const panelElements = document.querySelectorAll(".panel-dashboard")
            const resizeObserver = new ResizeObserver((_entries) => {
                updateContentPosition()
            })
            panelElements.forEach((panelElement) => {
                resizeObserver.observe(panelElement)
            })
            // this runs again each time a panel opens or closes: drop the previous observer
            return () => resizeObserver.disconnect()
        }
        return undefined
    }, [panels.updateTrigger])

    useEffect(() => {
        if (!elementsCache.has(extra_content_id)) {
            console.error(`Error display element ${extra_content_id}`, " because it doesn't exist")
        } else {
            if (target == "page") {
                updateContentPosition()
            }
        }

        const main = document.getElementById("main")
        if (main) main.addEventListener("scroll", handleScrollAndResize)
        window.addEventListener("resize", handleScrollAndResize)
        // The content sits over target_<id> from outside it: follow the target's size, which changes
        // without a window resize when the docked sidebar is narrowed or widened (#46). Elements send no
        // "resize" events, so #main is not listened to for that.
        const targetElement = document.getElementById(target_id)
        const targetObserver = new ResizeObserver(handleScrollAndResize)
        if (targetElement) targetObserver.observe(targetElement)
        // #main gets shorter, and everything in it moves down, when the job strip or alarm banner appears
        if (main) targetObserver.observe(main)

        return () => {
            targetObserver.disconnect()
            const main = document.getElementById("main")
            if (main) main.removeEventListener("scroll", handleScrollAndResize)
            window.removeEventListener("resize", handleScrollAndResize)
            eventBus.emit("updateState", { id: extra_content_id, isVisible: false, from: "extraContent(return)" })
        }
    }, [])

    const handleRefresh = () => {
        useUiContextFn.haptic()
        eventBus.emit("updateState", {
            id: extra_content_id,
            isVisible: true,
            forceRefresh: true,
            from: `extraContent(refresh)-${Date.now()}`,
        })
        updateContentPosition()
    }

    // the extension's frame is not inside the panel: it is placed over the body, so hide it while collapsed
    const handleCollapse = (collapsed: boolean) => {
        if (collapsed) {
            eventBus.emit("updateState", { id: extra_content_id, isVisible: false, from: "extraContent(collapse)" })
        } else {
            requestAnimationFrame(updateContentPosition)
        }
    }

    const PageRenderControls = () => (
        <div class="m-2 h-10 text-center">
            <ButtonImg
                m1
                nomin="yes"
                title={T("S50")}
                aria-label={T("S50")}
                icon={<RefreshIcon style={{ width: "0.8rem", height: "0.8rem" }} />}
                onclick={handleRefresh}
            />
            <FullScreenButton elementId={extra_content_id} />
        </div>
    )

    if (target === "page") {
        return (
            <div class="flex flex-col h-full overflow-hidden" id={id}>
                <div id={target_id} class="z-auto flex-1">
                    {/* content should fit this container */}
                </div>
                <PageRenderControls />
            </div>
        )
    }

    if (target === "panel") {
        const displayIcon = (icon && iconsList[icon]) || ""
        return (
            <Fragment>
                {/* PanelCard carries panel-dashboard: observed by the ResizeObserver above */}
                <PanelCard
                    id={id}
                    icon={displayIcon}
                    title={T(label)}
                    fillsFullScreen
                    class="max-h-[600px]"
                    expandedClass="h-auto min-h-[550px]"
                    onCollapse={handleCollapse}
                    controls={
                        <ButtonImg
                            xs
                            m1
                            nomin="yes"
                            title={T("S50")}
                            aria-label={T("S50")}
                            icon={<RefreshIcon style={{ width: "0.8rem", height: "0.8rem" }} />}
                            onclick={handleRefresh}
                        />
                    }>
                    <div class="flex flex-col flex-auto m-0 p-0 z-auto overflow-hidden" id={target_id}>
                        {/* content should fit this container */}
                    </div>
                </PanelCard>
            </Fragment>
        )
    }

    return null
}

export { ExtraContent, ExtraContentItem }

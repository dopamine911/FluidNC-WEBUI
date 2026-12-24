/*
 FullScreenButton.tsx - ESP3D WebUI component file

 Copyright (c) 2021 Alexandre Aussourd. All rights reserved.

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
import type { FunctionalComponent } from "preact"
import { ExitFullScreenIcon, FullScreenIcon } from "../Icons"
import { useUiContextFn } from "../../contexts"
import { useFullScreen } from "./useFullScreen"
import { T } from "../Translations"
import { ButtonImg } from "."

const iconStyle = { width: "1rem", height: "1rem" }

const FullScreenButton: FunctionalComponent<{ elementId: string }> = ({ elementId }) => {
    const { isFullScreen, toggle } = useFullScreen(elementId)
    const label = T(isFullScreen ? "S349" : "S348")
    return (
        <ButtonImg
            id="btn-screen"
            title={label}
            aria-label={label}
            m1
            icon={isFullScreen ? <ExitFullScreenIcon style={iconStyle} /> : <FullScreenIcon style={iconStyle} />}
            onclick={() => {
                useUiContextFn.haptic()
                toggle()
            }}
        />
    )
}

export default FullScreenButton

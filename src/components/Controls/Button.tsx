/*
 Button.tsx - ESP3D WebUI component file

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
import { createComponent } from "../Helpers"

/*
 * Local const
 *
 */

// daisyUI button (#31). Spacing modifiers keep spectre's px (m-1 4px, m-2 8px, m-05 1px).
// Tooltips are daisyUI's: the text comes from the data-tip attribute.
const modifiers = {
    // hook: disableNode (Helpers/components.tsx) skips nodes with this class
    donotdisable: "do-not-disable",
    // a button in a field's daisyUI join (Input, Terminal)
    group: "join-item",
    link: "btn-link",
    primary: "btn-primary",
    error: "btn-error",
    success: "btn-success",
    lg: "btn-lg",
    sm: "btn-sm",
    xs: "btn-xs",
    block: "btn-block",
    action: "btn-square",
    circle: "btn-circle",
    active: "btn-active",
    disable: "btn-disabled",
    tooltip: "tooltip",
    btooltip: "tooltip tooltip-bottom",
    ltooltip: "tooltip tooltip-left",
    rtooltip: "tooltip tooltip-right",
    mx2: "mx-2",
    m05: "m-px",
    m2: "m-2",
    m1: "m-1",
    mt1: "mt-1",
    min2rem: "min-w-10",
    min1rem: "min-w-5",
}
const Button = createComponent("button", "btn", modifiers)

export default Button

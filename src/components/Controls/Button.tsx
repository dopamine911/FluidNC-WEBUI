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
    group: "tw:join-item",
    link: "tw:btn-link",
    primary: "tw:btn-primary",
    error: "tw:btn-error",
    success: "tw:btn-success",
    lg: "tw:btn-lg",
    sm: "tw:btn-sm",
    xs: "tw:btn-xs",
    block: "tw:btn-block",
    action: "tw:btn-square",
    circle: "tw:btn-circle",
    active: "tw:btn-active",
    disable: "tw:btn-disabled",
    tooltip: "tw:tooltip",
    btooltip: "tw:tooltip tw:tooltip-bottom",
    ltooltip: "tw:tooltip tw:tooltip-left",
    rtooltip: "tw:tooltip tw:tooltip-right",
    mx2: "tw:mx-2",
    m05: "tw:m-px",
    m2: "tw:m-2",
    m1: "tw:m-1",
    mt1: "tw:mt-1",
    min2rem: "tw:min-w-10",
    min1rem: "tw:min-w-5",
}
const Button = createComponent("button", "tw:btn", modifiers)

export default Button

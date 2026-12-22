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

// daisyUI button (#31). Spectre's spacing utilities (m-1, mx-2…) and tooltips stay until their steps.
const modifiers = {
    // hook: disableNode (Helpers/components.tsx) skips nodes with this class
    donotdisable: "do-not-disable",
    // inside a spectre input-group (fields, step 3b): square the side that touches the input
    group: "input-group-btn tw:rounded-s-none",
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
    tooltip: "tooltip",
    btooltip: "tooltip-bottom",
    ltooltip: "tooltip tooltip-left",
    rtooltip: "tooltip tooltip-right",
    mx2: "mx-2",
    m05: "m-05",
    m2: "m-2",
    m1: "m-1",
    mt1: "mt-1",
    min2rem: "min2rem",
    min1rem: "min1rem",
}
const Button = createComponent("button", "tw:btn", modifiers)

export default Button

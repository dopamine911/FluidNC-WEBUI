/*
Toast.tsx - ESP3D WebUI component file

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

// daisyUI alert inside the daisyUI toast container (Toast/index.tsx) (#31); daisyUI has no primary alert
const modifiers = {
    primary: "tw:alert-info",
    success: "tw:alert-success",
    warning: "tw:alert-warning",
    error: "tw:alert-error",
}

type ToastComponent = ReturnType<typeof createComponent> & {
    Close: ReturnType<typeof createComponent>
}

const Toast = createComponent("div", "tw:alert", modifiers) as ToastComponent
Toast.Close = createComponent("button", "tw:btn tw:btn-xs tw:btn-circle tw:btn-ghost")

export default Toast

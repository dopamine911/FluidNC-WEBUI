/*
 Modal.tsx - ESP3D WebUI component file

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
const modifiers = {
    lg: "text-lg",
    large: "text-lg",
    sm: "text-sm",
    small: "text-sm",
}

type ModalComponent = ReturnType<typeof createComponent> & {
    Overlay: ReturnType<typeof createComponent>
    Container: ReturnType<typeof createComponent>
    Header: ReturnType<typeof createComponent>
    Body: ReturnType<typeof createComponent>
    Footer: ReturnType<typeof createComponent>
}

// daisyUI modal (#31), always open while rendered (ModalsContext adds and removes them). The backdrop
// must come after the box in the markup (daisyUI's grid puts it behind the box).
// Long content: the box stops at 95vh and only the body scrolls, so the title and the footer buttons
// stay in view (daisyUI's own box is 100vh and scrolls as a whole).
const Modal = createComponent("div", "tw:modal tw:modal-open", modifiers) as ModalComponent
Modal.Overlay = createComponent("div", "tw:modal-backdrop")
Modal.Container = createComponent("div", "tw:modal-box tw:max-h-[95vh] tw:flex tw:flex-col")
Modal.Header = createComponent("div", "tw:flex tw:items-center tw:justify-between tw:gap-2 tw:mb-3 tw:shrink-0")
Modal.Body = createComponent("div", "tw:min-h-0 tw:overflow-y-auto")
Modal.Footer = createComponent("div", "tw:modal-action tw:shrink-0")

export default Modal

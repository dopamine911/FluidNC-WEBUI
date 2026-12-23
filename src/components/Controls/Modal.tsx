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
type ModalComponent = ReturnType<typeof createComponent> & {
    Overlay: ReturnType<typeof createComponent>
    Container: ReturnType<typeof createComponent>
    Header: ReturnType<typeof createComponent>
    Body: ReturnType<typeof createComponent>
    Footer: ReturnType<typeof createComponent>
}

// daisyUI modal (#31), always open while rendered (ModalsContext adds and removes them). The backdrop
// must come after the box in the markup (daisyUI's grid puts it behind the box).
// It starts below the top bar (3rem): the backdrop over it kept taps from Quick Stop while a dialog was open.
// Long content: the box stops at 95% of that and only the body scrolls, so the title and the footer buttons
// stay in view (daisyUI's own box is 100vh and scrolls as a whole).
const Modal = createComponent("div", "modal modal-open top-12! h-[calc(100dvh-3rem)]!") as ModalComponent
Modal.Overlay = createComponent("div", "modal-backdrop")
Modal.Container = createComponent("div", "modal-box max-h-[calc(95dvh-3rem)] flex flex-col")
Modal.Header = createComponent("div", "flex items-center justify-between gap-2 mb-3 shrink-0")
Modal.Body = createComponent("div", "min-h-0 overflow-y-auto")
Modal.Footer = createComponent("div", "modal-action shrink-0")

export default Modal

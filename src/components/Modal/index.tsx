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
import type { FunctionalComponent } from "preact"
import { useEffect } from "preact/hooks"
import { useUiContextFn, useModalsContext } from "../../contexts"
import { Modal as SpectreModal } from "../Controls"
import { disableUI } from "../Helpers"
import { showConfirmationModal } from "./confirmModal"
import { showKeepConnected } from "./keepConnectedModal"
import { showProgressModal } from "./progressModal"
import { showModal } from "./genericModal"
import { showReleaseNotesModal } from "./releaseNotesModal"
import { showFirmwareUpdateModal } from "./firmwareUpdateModal"

/*
 * Local const
 *
 */

const ModalContainer: FunctionalComponent = () => {
    const { modals } = useModalsContext()
    // after every render, as the page behind may have changed too
    useEffect(() => disableUI(modals.modalList.length > 0))
    return (
        // z-index above the sidebar and the bar at the bottom (z-index 10000, src/areas/menu.tsx), so they are under the
        // backdrop. The top bar with Quick Stop is not (Controls/Modal.tsx)
        // do-not-disable: with an extension page in full screen the dialogs are inside that page
        <div class="do-not-disable z-[100000]">
            {modals.modalList &&
                modals.modalList.length > 0 &&
                modals.modalList.map((modal, index) => {
                    return (
                        <SpectreModal id={`modal-${modal.id}`} key={index} tabIndex="-1">
                            <SpectreModal.Container class={modal.isWide ? "sm:max-w-3xl" : ""}>
                                <SpectreModal.Header>
                                    <h2 className="m-0 text-lg font-semibold">{modal.title && modal.title}</h2>
                                    <button
                                        className={modal.hideclose ? "hidden" : "btn btn-sm btn-circle btn-ghost"}
                                        aria-label="Close"
                                        onClick={() => {
                                            useUiContextFn.haptic()
                                            modals.removeModal(index)
                                        }}>
                                        ✕
                                    </button>
                                </SpectreModal.Header>
                                <SpectreModal.Body>
                                    <div>{modal.content && modal.content}</div>
                                </SpectreModal.Body>
                                {modal.footer && <SpectreModal.Footer>{modal.footer}</SpectreModal.Footer>}
                            </SpectreModal.Container>
                            <SpectreModal.Overlay
                                aria-label="Close"
                                onClick={() => {
                                    useUiContextFn.haptic()
                                    if (modal.overlay) modals.removeModal(index)
                                }}
                            />
                        </SpectreModal>
                    )
                })}
        </div>
    )
}

export {
    ModalContainer,
    showConfirmationModal,
    showKeepConnected,
    showProgressModal,
    showModal,
    showReleaseNotesModal,
    showFirmwareUpdateModal,
}

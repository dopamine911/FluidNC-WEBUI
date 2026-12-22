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

interface ModalContainerProps {
    id?: string
}

const ModalContainer: FunctionalComponent<ModalContainerProps> = ({ id }) => {
    const { modals } = useModalsContext()
    if (modals.modalList && modals.modalList.length > 0 && id === "top_modals_container") {
        disableUI(true)
    }
    return (
        // z-index above #menu (z-index 10000, a flex item of #app) so the top navbar stays under the backdrop
        <div class="tw:z-[100000]" id={id}>
            {modals.modalList &&
                modals.modalList.length > 0 &&
                modals.modalList.map((modal, index) => {
                    return (
                        <SpectreModal id={`modal-${modal.id}`} key={index} tabIndex="-1">
                            <SpectreModal.Container>
                                <SpectreModal.Header>
                                    <div className="tw:text-lg tw:font-bold">{modal.title && modal.title}</div>
                                    <button
                                        className={
                                            modal.hideclose
                                                ? "tw:hidden"
                                                : "tw:btn tw:btn-sm tw:btn-circle tw:btn-ghost"
                                        }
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

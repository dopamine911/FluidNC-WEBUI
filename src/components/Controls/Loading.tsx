/*
 Loading.tsx - ESP3D WebUI component file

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

interface LoadingProps {
    /** Large spinner (2rem tall area); `lg` is the same */
    large?: boolean
    lg?: boolean
    /** Extra classes on the wrapper, e.g. spacing */
    class?: string
}

/*
 * Spinner shown while something loads. daisyUI `loading` (issue #31), sized and centred like the
 * spectre `.loading` it replaces: small = 0.8rem spinner in a 0.8rem area, large = 1.6rem spinner
 * in a 2rem area, primary colour.
 */
const Loading: FunctionalComponent<LoadingProps> = ({ large, lg, class: className = "" }) => {
    const big = large || lg
    return (
        <div
            class={`tw:flex tw:items-center tw:justify-center ${big ? "tw:min-h-8" : "tw:min-h-[0.8rem]"} ${className}`.trim()}>
            <span
                class={`tw:loading tw:loading-spinner tw:text-primary ${big ? "tw:w-[1.6rem]" : "tw:w-[0.8rem]"}`}
                role="status"
                aria-label="Loading"
            />
        </div>
    )
}

export default Loading

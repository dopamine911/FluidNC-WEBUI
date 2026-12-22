/*
 components.tsx - ESP3D WebUI helpers file

 Copyright (c) 2021 Alexandre Aussourd. All rights reserved.
 Modified by Luc LEBOSSE 2021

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
import type { ComponentType, JSX } from "preact"
import { useUiContextFn } from "../../contexts"
import type { DependItem } from "../../types/dependencies.types"

interface ResponsiveProps {
    col: number
    [key: string]: any
}

// spectre's .column, a flex cell of a columns row (#31): the gutter, and full width on phones (max-xs)
const columnClass = "tw:flex-1 tw:max-w-full tw:px-2 tw:max-xs:basis-full tw:max-xs:w-full"

// spectre's .table (ScanAp, ScanPacksList) (#31): cells keep spectre's padding (12px 8px) and rules
const tableClass =
    "tw:w-full tw:border-collapse tw:text-left tw:[&_th]:border-b-2 tw:[&_th]:border-base-300 tw:[&_th]:py-3 tw:[&_th]:px-2 tw:[&_td]:border-b tw:[&_td]:border-base-300 tw:[&_td]:py-3 tw:[&_td]:px-2"

// spectre's grid (col-N, col-md-N…) (#31): a column is flex-none and N/12 wide, breakpoints are the max-*
// variants (tailwind.css). Tailwind only generates classes written out in full, so every width is listed.
const colWidths = {
    "": [
        "",
        "tw:flex-none tw:w-1/12",
        "tw:flex-none tw:w-2/12",
        "tw:flex-none tw:w-3/12",
        "tw:flex-none tw:w-4/12",
        "tw:flex-none tw:w-5/12",
        "tw:flex-none tw:w-6/12",
        "tw:flex-none tw:w-7/12",
        "tw:flex-none tw:w-8/12",
        "tw:flex-none tw:w-9/12",
        "tw:flex-none tw:w-10/12",
        "tw:flex-none tw:w-11/12",
        "tw:flex-none tw:w-full",
    ],
    xs: [
        "",
        "tw:max-xs:flex-none tw:max-xs:w-1/12",
        "tw:max-xs:flex-none tw:max-xs:w-2/12",
        "tw:max-xs:flex-none tw:max-xs:w-3/12",
        "tw:max-xs:flex-none tw:max-xs:w-4/12",
        "tw:max-xs:flex-none tw:max-xs:w-5/12",
        "tw:max-xs:flex-none tw:max-xs:w-6/12",
        "tw:max-xs:flex-none tw:max-xs:w-7/12",
        "tw:max-xs:flex-none tw:max-xs:w-8/12",
        "tw:max-xs:flex-none tw:max-xs:w-9/12",
        "tw:max-xs:flex-none tw:max-xs:w-10/12",
        "tw:max-xs:flex-none tw:max-xs:w-11/12",
        "tw:max-xs:flex-none tw:max-xs:w-full",
    ],
    sm: [
        "",
        "tw:max-sm:flex-none tw:max-sm:w-1/12",
        "tw:max-sm:flex-none tw:max-sm:w-2/12",
        "tw:max-sm:flex-none tw:max-sm:w-3/12",
        "tw:max-sm:flex-none tw:max-sm:w-4/12",
        "tw:max-sm:flex-none tw:max-sm:w-5/12",
        "tw:max-sm:flex-none tw:max-sm:w-6/12",
        "tw:max-sm:flex-none tw:max-sm:w-7/12",
        "tw:max-sm:flex-none tw:max-sm:w-8/12",
        "tw:max-sm:flex-none tw:max-sm:w-9/12",
        "tw:max-sm:flex-none tw:max-sm:w-10/12",
        "tw:max-sm:flex-none tw:max-sm:w-11/12",
        "tw:max-sm:flex-none tw:max-sm:w-full",
    ],
    md: [
        "",
        "tw:max-md:flex-none tw:max-md:w-1/12",
        "tw:max-md:flex-none tw:max-md:w-2/12",
        "tw:max-md:flex-none tw:max-md:w-3/12",
        "tw:max-md:flex-none tw:max-md:w-4/12",
        "tw:max-md:flex-none tw:max-md:w-5/12",
        "tw:max-md:flex-none tw:max-md:w-6/12",
        "tw:max-md:flex-none tw:max-md:w-7/12",
        "tw:max-md:flex-none tw:max-md:w-8/12",
        "tw:max-md:flex-none tw:max-md:w-9/12",
        "tw:max-md:flex-none tw:max-md:w-10/12",
        "tw:max-md:flex-none tw:max-md:w-11/12",
        "tw:max-md:flex-none tw:max-md:w-full",
    ],
    lg: [
        "",
        "tw:max-lg:flex-none tw:max-lg:w-1/12",
        "tw:max-lg:flex-none tw:max-lg:w-2/12",
        "tw:max-lg:flex-none tw:max-lg:w-3/12",
        "tw:max-lg:flex-none tw:max-lg:w-4/12",
        "tw:max-lg:flex-none tw:max-lg:w-5/12",
        "tw:max-lg:flex-none tw:max-lg:w-6/12",
        "tw:max-lg:flex-none tw:max-lg:w-7/12",
        "tw:max-lg:flex-none tw:max-lg:w-8/12",
        "tw:max-lg:flex-none tw:max-lg:w-9/12",
        "tw:max-lg:flex-none tw:max-lg:w-10/12",
        "tw:max-lg:flex-none tw:max-lg:w-11/12",
        "tw:max-lg:flex-none tw:max-lg:w-full",
    ],
    xl: [
        "",
        "tw:max-xl:flex-none tw:max-xl:w-1/12",
        "tw:max-xl:flex-none tw:max-xl:w-2/12",
        "tw:max-xl:flex-none tw:max-xl:w-3/12",
        "tw:max-xl:flex-none tw:max-xl:w-4/12",
        "tw:max-xl:flex-none tw:max-xl:w-5/12",
        "tw:max-xl:flex-none tw:max-xl:w-6/12",
        "tw:max-xl:flex-none tw:max-xl:w-7/12",
        "tw:max-xl:flex-none tw:max-xl:w-8/12",
        "tw:max-xl:flex-none tw:max-xl:w-9/12",
        "tw:max-xl:flex-none tw:max-xl:w-10/12",
        "tw:max-xl:flex-none tw:max-xl:w-11/12",
        "tw:max-xl:flex-none tw:max-xl:w-full",
    ],
}

const getColClasses = ({ col, ...responsive }: ResponsiveProps): string => {
    const responsiveClasses = Object.entries(responsive).map(([key, n]) => colWidths[key as keyof typeof colWidths][n])
    return `tw:px-2 tw:max-w-full ${colWidths[""][col]} ${responsiveClasses.join(" ")}`
}

const generateUID = (): string => Math.random().toString(36).substr(2, 9)

interface CreateComponentProps {
    is?: keyof JSX.IntrinsicElements | ComponentType<any>
    class?: string
    id?: string
    [key: string]: any
}

type ClassModifier = Record<string, string>

const createComponent =
    (is: keyof JSX.IntrinsicElements | ComponentType<any>, className: string, classModifier: ClassModifier = {}) =>
    ({ is: Tag = is, class: c = "", id = "", ...props }: CreateComponentProps) => {
        const splittedArgs = Object.keys(props).reduce<{ classes: string[]; props: Record<string, any> }>(
            (acc, curr) => {
                // own keys only, as before; read the value once so it is narrowed to string
                const modifier = Object.hasOwn(classModifier, curr) ? classModifier[curr] : undefined
                if (modifier !== undefined) {
                    return {
                        classes: [...acc.classes, modifier],
                        props: acc.props,
                    }
                }
                return {
                    classes: [...acc.classes],
                    props: { ...acc.props, [curr]: (props as any)[curr] },
                }
            },
            { classes: [], props: {} }
        )
        const classNames = `${className} ${splittedArgs.classes.join(" ")} ${c}`.trim()
        return <Tag class={classNames} id={id} {...splittedArgs.props} />
    }

/*
 * Ugly hack to avoid unwished tab stop to reach button not supposed to be accessed
 *
 */
function disableNode(node: HTMLElement | null, state: boolean, ignore?: string): void {
    if (!node) return
    if (ignore && node.id == ignore) return
    for (const child of node.children) {
        if (!child.classList.contains("do-not-disable")) disableNode(child as HTMLElement, state, ignore)
    }
    if (state) {
        node.setAttribute("disabled", "true")
        //this is a hack to avoid tab stop on dropdown-toggle when disabled
        if (node.classList.contains("dropdown-toggle")) {
            ;(node as any).tabIndex = "-1"
        }
    } else {
        node.removeAttribute("disabled")
        //remove the hack to avoid tab stop on dropdown-toggle when disabled
        if (node.classList.contains("dropdown-toggle")) {
            ;(node as any).tabIndex = "0"
        }
    }
}

function disableUI(state: boolean = true, ignore?: string): void {
    disableNode(document.getElementById("main"), state, ignore)
    disableNode(document.getElementById("info"), state, ignore)
    disableNode(document.getElementById("menu"), state, ignore)
}

const generateDependIds = (depend: DependItem[] | undefined, settings: any): any[] => {
    const dependIds: any[] = []
    if (Array.isArray(depend)) {
        depend.forEach((d) => {
            if (d.id) {
                const element = useUiContextFn.getElement(d.id, settings)
                if (element) dependIds.push(element.value)
            }
            if (d.orGroups) {
                d.orGroups.forEach((group) => {
                    dependIds.push(...generateDependIds(group, settings))
                })
            }
        })
    }
    return dependIds
}

//this won't change as it is initalised with [ESP800] which is call at start
const connectionDepend = (depend: DependItem[] | undefined, connectionsettings: any): boolean => {
    if (Array.isArray(depend)) {
        return depend.every((d) => {
            if (d.connection_id && connectionsettings[d.connection_id]) {
                const quote = d.value && d.value.trim().endsWith("'") ? "'" : ""
                if (d.value) {
                    return eval(quote + connectionsettings[d.connection_id] + quote + d.value)
                } else if (d.contains) {
                    return eval(`'${connectionsettings[d.connection_id]}'` + `.indexOf('${d.contains}')!=-1`)
                }
            }
            return true
        })
    }
    return true
}

//this is dynamic as it is depending on the preferences settings
const settingDepend = (depend: DependItem[] | undefined, settings: any, connectionsettings: any): boolean => {
    if (Array.isArray(depend)) {
        return depend.every((d) => {
            if (d.id) {
                const element = useUiContextFn.getElement(d.id, settings)
                if (typeof d.value !== "undefined") {
                    return element ? element.value === d.value : false === d.value
                } else if (typeof d.notvalue !== "undefined") {
                    return element ? element.value !== d.notvalue : false !== d.notvalue
                }
            }
            if (d.orGroups) {
                return d.orGroups.some((group) => checkDependencies(group, settings, connectionsettings))
            }
            return true
        })
    }
    return true
}

const checkDependencies = (depend: DependItem[] | undefined, settings: any, connectionsettings: any): boolean => {
    if (Array.isArray(depend)) {
        return depend.every((d) => {
            if (d.id) {
                return settingDepend([d], settings, connectionsettings)
            }
            if (d.connection_id) {
                return connectionDepend([d], connectionsettings)
            }
            if (d.orGroups) {
                return d.orGroups.some((group) => checkDependencies(group, settings, connectionsettings))
            }
            return true
        })
    }
    return true
}

export {
    createComponent,
    disableNode,
    disableUI,
    generateUID,
    columnClass,
    tableClass,
    getColClasses,
    generateDependIds,
    connectionDepend,
    checkDependencies,
}
export type { ResponsiveProps, CreateComponentProps, ClassModifier, DependItem }

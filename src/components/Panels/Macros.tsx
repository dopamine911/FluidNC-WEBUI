/*
Macros.js - ESP3D WebUI component file

 Copyright (c) 2021 Luc LEBOSSE. All rights reserved.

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

/*
 Macros from the Interface settings, by group, and FluidNC's own macro0-macro3 from config.yaml (#56). A button
 is off while its macro could not run at once: the command would wait and start by itself when the job ends.
 The keyboard shortcuts click the buttons by id, so a button that is off also turns its shortcut off.
*/
import type { FunctionalComponent, ComponentChildren } from "preact"
import { useEffect, useState } from "preact/hooks"
import { T } from "../Translations"
import { panelBodyClass, panelListClass } from "./classes"
import { PanelCard } from "./Card"
import { ConfigFileIcon, MacrosIcon } from "../Icons"
import { useUiContext } from "../../contexts"
import { useHttpQueue, useTargetCommands } from "../../hooks"
import { iconsFeather } from "../Images"
import { iconsTarget, useTargetContextFn, files, variablesList } from "../../targets"
import type { TargetContextFn } from "../../targets/types"
import { parseConfigMacros, runsAtOnce, splitCommands, uiURL } from "../Helpers"
import type { ConfigMacro } from "../Helpers"
import { press, useMachineLocks } from "./axisCommands"

type MacroType = "FS" | "SD" | "URI" | "CMD"

interface MacroSetting {
    id: string
    value: { name: string; initial: string }[]
}

interface MacroButton {
    id: string
    name: string
    action: string
    type: MacroType
    icon: string
    group: string
    color: string
    when: string
}

// The colour a macro was given is a dot: a filled button means a state (Helpers/buttonState.ts)
const dotClass: Record<string, string> = {
    info: "bg-info",
    success: "bg-success",
    warning: "bg-warning",
    error: "bg-error",
}

// Read once; undefined = not yet. A change in config.yaml needs a restart of the controller anyway
let configMacros: ConfigMacro[] | undefined

const MacrosPanel: FunctionalComponent = () => {
    const { uisettings } = useUiContext()
    const { processData } = useTargetContextFn as TargetContextFn
    const { targetCommands, failToast } = useTargetCommands()
    const { createNewRequest } = useHttpQueue()
    const { busy, locked } = useMachineLocks()
    const [, setLoaded] = useState(Boolean(configMacros))
    const iconsList: Record<string, ComponentChildren> = { ...iconsTarget, ...iconsFeather }

    // FluidNC does not answer while the machine moves
    useEffect(() => {
        if (configMacros || busy) return
        createNewRequest(
            uiURL("command", { plain: "$/macros" }),
            { method: "GET", id: "configMacros", max: 1 },
            {
                onSuccess: (answer: string) => {
                    configMacros = parseConfigMacros(answer)
                    setLoaded(true)
                },
            }
        )
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [busy])

    const sendCommand = (command: string): void => {
        targetCommands(command, undefined, undefined, {
            onSuccess: (result: string) => processData("response", result),
            onFail: failToast,
        })
    }

    const runMacro = ({ action, type }: MacroButton): void => {
        switch (type) {
            case "FS":
                sendCommand(`[ESP700]${action}`)
                break
            case "SD":
                sendCommand(files.command("DIRECTSD", "play", "", action).cmd.trim())
                break
            case "URI": {
                //open new page or silent command
                const uri = action.trim()
                if (uri.startsWith("[SILENT]"))
                    fetch(uri.replace("[SILENT]", ""), { mode: "cors" }).catch((error) =>
                        console.log(`Request failed: ${error.message}`)
                    )
                else window.open(uri)
                break
            }
            case "CMD":
                splitCommands(action).forEach(sendCommand)
                break
        }
    }

    const canRun = ({ action, type, when }: MacroButton): boolean => {
        if (type == "URI") return true
        if (type == "FS" || type == "SD" || when == "idle") return !locked
        // in Alarm too: $X and $H are what gets the machine out of it
        return !busy || runsAtOnce(action, variablesList.commands)
    }

    const macros = (uisettings.getValue("macros") as MacroSetting[]).map(({ id, value }): MacroButton => ({
        ...(Object.fromEntries(value.map(({ name, initial }) => [name, initial])) as unknown as MacroButton),
        id,
    }))
    const groupNames = [...new Set(macros.map(({ group }) => group.trim()))]
    const groups = groupNames
        // macros without a group come first
        .sort((a, b) => Number(a != "") - Number(b != ""))
        .map((name) => ({
            name,
            buttons: macros
                .filter(({ group }) => group.trim() == name)
                .map((macro) => ({
                    id: macro.id,
                    label: macro.name,
                    title: macro.action,
                    icon: iconsList[macro.icon],
                    dot: dotClass[macro.color],
                    enabled: canRun(macro),
                    run: () => runMacro(macro),
                })),
        }))
    if (configMacros?.length)
        groups.push({
            name: T("S281"),
            buttons: configMacros.map(({ index, gcode }) => ({
                id: `configMacro${index}`,
                label: `Macro ${index}`,
                title: gcode,
                icon: <ConfigFileIcon />,
                dot: undefined,
                enabled: !locked,
                run: () => sendCommand(`$Macros/Run=${index}`),
            })),
        })

    return (
        <PanelCard id="macrosPanel" class={panelListClass} icon={<MacrosIcon />} title={T("macros")}>
            <div class={`${panelBodyClass} gap-3 py-3`}>
                {groups.map(({ name, buttons }) => (
                    <div key={name} role="group" aria-label={name || T("macros")}>
                        {name && <div class="mb-1.5 text-sm font-semibold">{name}</div>}
                        <div class="grid grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] gap-1.5">
                            {buttons.map(({ id, label, title, icon, dot, enabled, run }) => (
                                <button
                                    key={id}
                                    type="button"
                                    id={id}
                                    class="btn h-auto min-h-11 px-3 py-1 justify-start gap-2 [&_svg]:shrink-0 [&_svg]:size-4"
                                    title={title}
                                    disabled={!enabled}
                                    onClick={(e) => press(e, run)}>
                                    {icon}
                                    <span class="flex-1 min-w-0 text-left wrap-anywhere">{label}</span>
                                    {dot && <span class={`shrink-0 size-2 rounded-full ${dot}`} />}
                                </button>
                            ))}
                        </div>
                    </div>
                ))}
            </div>
        </PanelCard>
    )
}

const MacrosPanelElement = {
    id: "macrosPanel",
    content: <MacrosPanel />,
    name: "macros",
    icon: <MacrosIcon />,
    show: "showmacrospanel",
    onstart: "openmacrosonstart",
    settingid: "macros",
}

export { MacrosPanel, MacrosPanelElement }

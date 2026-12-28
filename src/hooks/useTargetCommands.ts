/*
 useSettings.js - ESP3D WebUI hooks file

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

import { uiURL, isRealtime, isStop, replaceVariables, startsSomething } from "../components/Helpers"
import { T } from "../components/Translations"
import { useState } from "preact/hooks"
import { useHttpFn } from "./useHttpQueue"
import { variablesList, processor, useTargetContextFn } from "../targets"
import { useToastsContext } from "../contexts/ToastsContext"
import { getWebSocketService } from "../hooks/useWebSocketService"

// Counts the stops (Hold, Quick Stop, Soft Reset, jog stop), for work of several steps that must not go on after one
let stopCount = 0
const getStopCount = (): number => stopCount

// The second copy of a Hold or safety door, which Resume takes back. Not that of a reset or jog stop: a move that was on
// its way must not run after those, also if Resume is pressed
const resentHoldId = "resent-hold"
const isHold = (command: string): boolean => command == "!" || command == "\x84"

const useTargetCommands = () => {
    const [_isLoading, setIsLoading] = useState(false)
    const { createNewRequest, createNewTopRequest, cancelCommands, removeRequests } = useHttpFn
    const { toasts } = useToastsContext()

    const failToast = (error: string) => {
        // cancelWaitingCommands() says it once for all of them
        if (error == T("S461")) return
        // the connection lost screen says it already
        if (!getWebSocketService()?.isLost()) toasts.addToast({ content: error, type: "error" })
        console.log(error)
    }

    // A stop overtakes what waits in the page. None of that may start anything afterwards: a jog that waited behind a
    // file list would run with nobody expecting it.
    // resend: sends the stop again, behind a command that is already on its way
    const cancelWaitingCommands = (resend: () => void): void => {
        stopCount++
        const { count, isOneOnItsWay } = cancelCommands(startsSomething, T("S461"))
        if (count > 0) toasts.addToast({ content: T("S461"), type: "error" })
        if (isOneOnItsWay) resend()
    }

    // targetsCommands is the primary gateway for sending commands to a controller device.
    // commands:
    //    commands is a list of commands to send.  It can take many forms:
    //    * a string containing a single command
    //    * a string containing multiple commands separated by a delimiter
    //    * an array of single command strings or functions returning single command strings
    //    * a function that returns any of the above forms
    // delimiter:
    //    if delimiter is defined, it is used to separate the commands string
    //    into an array of single command strings
    // methodID:
    //    Sn object containing extra fields to add to the "method" object.
    //    It can be used to add, for example, "id:" and "max:" fields as needed
    // callbacks:
    //    callbacks is an object containing onSuccess: and onFail: fields to handle
    //    command success and failure.
    //    If callbacks is not defined, on success, noting is done and on failure,
    //    failToast as defined above is called
    //
    // Prior to sending each individual command, its string is processed with
    // "replaceVariables" to modify the command in a target-dependent manner

    const targetCommands = (
        commands: string | (() => string[]) | (string | (() => string))[],
        delimiter?: string | null | undefined | number,
        methodID?: { id?: string; max?: number; echo?: boolean },
        callbacks?: { onSuccess?: (result: string) => void; onFail?: (error: string) => void }
    ) => {
        if (typeof commands === "function") {
            commands = commands()
        }

        let cmdarr: (string | (() => string))[]
        if (typeof commands === "string") {
            if (typeof delimiter === "string") {
                cmdarr = commands.split(delimiter)
            } else {
                cmdarr = [commands]
            }
        } else {
            cmdarr = commands
        }

        let method = {
            method: "GET",
        }

        // Additional fields can be added to the method object
        if (methodID?.id != null) {
            Object.assign(method, { id: methodID.id })
        }

        if (methodID?.max != null) {
            Object.assign(method, { max: methodID.max })
        }

        if (!callbacks) {
            callbacks = {
                // The default success action is to do nothing
                onSuccess: (_result) => {},
                // The default failure action is to create a toast with the error message
                onFail: failToast,
            }
        }

        let sessionId: string | undefined = ""
        const ws = getWebSocketService()
        if (ws) {
            sessionId = ws.getSessionId()
        }

        // FluidNC handles single characters such as Hold at once, so they need not wait for a file list or an upload that
        // is on its way: they go over the WebSocket. Only up to the first other command: the order stays as written
        let canOvertake = true

        // Commands is now an object (probaby an array)
        cmdarr.forEach((command: string | (() => string)) => {
            let cmd: string
            if (typeof command === "string") {
                cmd = command
            } else {
                cmd = command()
            }
            let replaced = replaceVariables(variablesList.commands, cmd)

            // trimmed before the names are replaced: \xA0 (flood coolant) counts as a space
            const character = replaceVariables(variablesList.commands, cmd.trim())
            canOvertake &&= isRealtime([character])
            const echo =
                methodID?.echo == undefined || methodID.echo === true
                    ? replaceVariables(variablesList.commands, cmd, true)
                    : undefined
            const isSent = canOvertake && getWebSocketService()?.sendRealtime(character) === true

            let args = {
                cmd: replaced,
            }
            if (sessionId) {
                Object.assign(args, { PAGEID: sessionId })
            }

            if (isSent) {
                console.log(`cmd ${replaced} (at once)`)
                if (character == "~") removeRequests(resentHoldId)
                if (isStop(character))
                    cancelWaitingCommands(() =>
                        createNewTopRequest(uiURL("command", args), {
                            method: "GET",
                            ...(isHold(character) && { id: resentHoldId }),
                        })
                    )
                if (echo) useTargetContextFn.processData("echo", echo)
                callbacks?.onSuccess?.("")
                return
            }
            // its own object: the queue reads the echo when the command is sent, so with a shared one the terminal
            // showed the last command of a list for each of them
            const request = { ...method, ...(echo != undefined && { echo }) }

            console.log(`cmd ${replaced}`)
            createNewRequest(uiURL("command", args), request, callbacks)
        })
    }

    const sendSerialCmd = (cmd: string, updateUI: (res: any) => void) => {
        const callbacks = {
            onSuccess: (result: unknown) => {
                //Result is handled on ws so just do nothing
                if (updateUI) updateUI(result)
            },
            onFail: (error: string) => {
                setIsLoading(false)
                failToast(error)
                processor.stopCatchResponse()
            },
        }
        targetCommands(cmd, undefined, undefined, callbacks)
    }

    return {
        targetCommands,
        sendSerialCmd,
        failToast,
    }
}

export { getStopCount, useTargetCommands }

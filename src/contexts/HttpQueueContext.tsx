/*
 HttpQueueContext.tsx - ESP3D WebUI context file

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
import type { FunctionalComponent } from "preact"
import { createContext } from "preact"
import { useContext, useRef } from "preact/hooks"
import { httpAdapter } from "../adapters"
import { commandInURL } from "../components/Helpers/macros"
import { useUiContext } from "./UiContext"
import { getWebSocketService } from "../hooks/useWebSocketService"
import { useTargetContext } from "../targets"

// Type definitions
interface HttpRequest {
    id: string
    url: string
    params: any
    onSuccess: (response: any) => void
    onFail?: ((error: string) => void) | null
    onProgress?: (percent: number) => void
    // taken from the queue without being sent; reason: none if whoever sent it removed it
    onRemoved?: (reason?: string) => void
}

interface CancelledCommands {
    // how many were waiting
    count: number
    // one of them is on its way and may still arrive
    isOneOnItsWay: boolean
}

interface HttpQueueContextValue {
    addInQueue: (request: HttpRequest) => void
    addInTopQueue: (request: HttpRequest) => void
    removeRequests: (requestIds: string | string[]) => void
    getCurrentRequest: () => any
    cancelCommands: (isCancelled: (command: string) => boolean, reason: string) => CancelledCommands
    removeAllRequests: (reason?: string) => void
    processRequests: () => void
}

interface HttpQueueContextProviderProps {
    children: any
}

let counterNoAnswer = 0
const MaxNoAnswerNb = 4

/*
 * Local const
 *
 */
const HttpQueueContext = createContext<HttpQueueContextValue | undefined>(undefined)
const useHttpQueueContext = (): HttpQueueContextValue => {
    const context = useContext(HttpQueueContext)
    // Allow usage before provider is mounted (for circular dependencies with WsContext)
    if (!context) {
        return {
            addInQueue: () => {},
            addInTopQueue: () => {},
            removeRequests: () => {},
            getCurrentRequest: () => null,
            cancelCommands: () => ({ count: 0, isOneOnItsWay: false }),
            removeAllRequests: () => {},
            processRequests: () => {},
        }
    }
    return context
}

const HttpQueueContextProvider: FunctionalComponent<HttpQueueContextProviderProps> = ({ children }) => {
    const { processData } = useTargetContext()
    const requestQueue = useRef<HttpRequest[]>([]) // Http queue for every components
    const isBusy = useRef<boolean>(false)
    const currentRequest = useRef<any>(undefined)
    const requestBeingSent = useRef<HttpRequest | undefined>(undefined)
    const { connection } = useUiContext()

    //Add new Request to queue
    const addInQueue = (newRequest: HttpRequest) => {
        requestQueue.current = [...requestQueue.current, newRequest]
        if (!isBusy.current) executeHttpCall()
    }

    //Add new Request to top of queue
    const addInTopQueue = (newRequest: HttpRequest) => {
        requestQueue.current = [newRequest, ...requestQueue.current]
        if (!isBusy.current) executeHttpCall()
    }

    // Remove finished request from queue. Not simply the first one: after an abort the finished request is no
    // longer in the queue, and the first one is still waiting to be sent
    const removeRequestDone = (request: HttpRequest) => {
        requestQueue.current = requestQueue.current.filter((other) => other !== request)
        currentRequest.current = null
    }

    //Remove finished request from queue
    const removeRequests = (requestIds: string | string[]) => {
        const idsArray = Array.isArray(requestIds) ? requestIds : [requestIds]
        requestQueue.current.forEach((request) => {
            if (idsArray.includes(request.id) && request !== requestQueue.current[0]) request.onRemoved?.()
        })
        const updatedRequestQueue = [...requestQueue.current].filter(({ id }) => {
            return !idsArray.includes(id)
        })
        requestQueue.current = updatedRequestQueue
    }

    //Get current active request in queue
    const getCurrentRequest = () => {
        return currentRequest.current
    }

    // Takes waiting commands out of the queue. reason: for whoever sent them. It looks at the address, so that no
    // sender, such as an extension, can forget to say that its request is a command
    const cancelCommands = (isCancelled: (command: string) => boolean, reason: string): CancelledCommands => {
        const matches = ({ url }: HttpRequest): boolean => {
            const command = commandInURL(url)
            return command != undefined && isCancelled(command)
        }
        const sending = isBusy.current ? requestBeingSent.current : undefined
        const cancelled = requestQueue.current.filter((request) => request !== sending && matches(request))
        requestQueue.current = requestQueue.current.filter((request) => !cancelled.includes(request))
        cancelled.forEach((request) => request.onRemoved?.(reason))
        return { count: cancelled.length, isOneOnItsWay: sending != undefined && matches(sending) }
    }

    //Remove all request from queue
    const removeAllRequests = (reason?: string) => {
        // the one being sent ends through its onFail
        const waiting = requestQueue.current.slice(isBusy.current ? 1 : 0)
        if (currentRequest.current) currentRequest.current.abort()
        requestQueue.current = []
        waiting.forEach((request) => request.onRemoved?.(reason))
        currentRequest.current = null
    }

    //Process requests from queue
    const processRequests = () => {
        executeHttpCall()
    }

    //Process query in queue
    const executeHttpCall = async () => {
        const [request] = requestQueue.current
        // processRequests() can be called with nothing queued
        if (!request) {
            isBusy.current = false
            return
        }
        isBusy.current = true
        requestBeingSent.current = request
        const { url, params, onSuccess, onFail, onProgress } = request
        let is401Error = false
        const isFileRequest = params.body != undefined || /\/(files|upload)(\?|$)/.test(url)
        if (isFileRequest) getWebSocketService()?.setFileRequest(true)
        try {
            currentRequest.current = httpAdapter(url, params, (percent: number) => {
                if (isFileRequest) getWebSocketService()?.noteAnswer()
                onProgress?.(percent)
            })
            if (params.echo) {
                processData("echo", params.echo)
            }
            const response = await currentRequest.current.response
            onSuccess(response)
            counterNoAnswer = 0
        } catch (e: any) {
            if (e.code == 401) {
                is401Error = true
                connection.setConnectionState({
                    connected: connection.connectionState.connected,
                    page: "notauthenticated",
                })
            } else if (e.code == 499) {
                //just do not raise error screen
            } else {
                if (!e.code) {
                    counterNoAnswer++
                    console.log("Connection lost ?", counterNoAnswer)
                    if (counterNoAnswer > MaxNoAnswerNb) {
                        counterNoAnswer = 0
                        getWebSocketService()?.reportLost()
                    }
                }
            }
            if (onFail) {
                onFail(e.message) //to-check
            }
        } finally {
            if (isFileRequest) getWebSocketService()?.setFileRequest(false)
            //check if need to remove or not
            if (!is401Error) {
                removeRequestDone(request)
                if (requestQueue.current.length > 0) {
                    executeHttpCall()
                } else {
                    isBusy.current = false
                }
            } else {
                currentRequest.current = null
            }
        }
    }

    return (
        <HttpQueueContext.Provider
            value={{
                addInQueue,
                addInTopQueue,
                removeRequests,
                getCurrentRequest,
                cancelCommands,
                removeAllRequests,
                processRequests,
            }}>
            {children}
        </HttpQueueContext.Provider>
    )
}

export { HttpQueueContextProvider, useHttpQueueContext }
export type { CancelledCommands, HttpQueueContextValue, HttpRequest }

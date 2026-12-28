/*
 useHttpQueue.tsx - ESP3D WebUI hooks file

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
import { useState, useRef } from "preact/hooks"
import { useHttpQueueContext } from "../contexts"
import type { HttpQueueContextValue } from "../contexts/HttpQueueContext"
import { generateUID } from "../components/Helpers"
import { T } from "../components/Translations"
import { getWebSocketService } from "./useWebSocketService"

// Type definitions
interface HttpRequestParams {
    id?: string
    method?: string
    echo?: string
    max?: number
    [key: string]: any
}

interface HttpCallbacks {
    onSuccess?: (result: string) => void
    onFail?: (error: string) => void
    onProgress?: (percent: number) => void
}

interface HttpRequest {
    id: string
    url: string
    params: HttpRequestParams
    onSuccess: (result: string | Blob) => void
    onProgress: (e: ProgressEvent) => void
    onFail: ((error: string) => void) | null
    onRemoved?: (reason?: string) => void
}

interface HttpQueueReturn {
    createNewRequest: (url: string, params: HttpRequestParams, callbacks?: HttpCallbacks) => void
    processRequestsNow: () => void
    createNewTopRequest: (url: string, params: HttpRequestParams, callbacks?: HttpCallbacks) => void
    abortRequest: (id?: string) => void
    setKillOnUnmount: (kill: boolean) => void
}

interface UseHttpFn {
    createNewRequest: (url: string, params: HttpRequestParams, callbacks?: HttpCallbacks) => void
    createNewTopRequest: (url: string, params: HttpRequestParams, callbacks?: HttpCallbacks) => void
    cancelCommands: HttpQueueContextValue["cancelCommands"]
    removeRequests: HttpQueueContextValue["removeRequests"]
    abortRequest: (id?: string) => void
    removeAllRequests: () => void
}

const useHttpFn: UseHttpFn = {} as UseHttpFn

// A command must not wait in the queue for the connection to come back and then move the machine. The page is gone
// while the connection is lost, but extension frames stay and can still send
const refuseWhileLost = (onFail: HttpCallbacks["onFail"]): boolean => {
    if (!getWebSocketService()?.isLost()) return false
    onFail?.(T("S10"))
    return true
}

/*
 * Local const
 *
 */
const useHttpQueue = (): HttpQueueReturn => {
    const {
        addInQueue,
        addInTopQueue,
        removeRequests,
        getCurrentRequest,
        cancelCommands,
        removeAllRequests,
        processRequests,
    } = useHttpQueueContext()
    const [_killOnUnmount, setKillOnUnmount] = useState<boolean>(true)
    const localRequests = useRef<string[]>([])

    const createNewTopRequest = (url: string, params: HttpRequestParams, callbacks: HttpCallbacks = {}): void => {
        const { onSuccess: onSuccessCb, onFail: onFailCb, onProgress: onProgressCb } = callbacks
        if (refuseWhileLost(onFailCb)) return
        const id = params.id ? params.id : generateUID()
        localRequests.current = [...localRequests.current, id]
        addInTopQueue({
            id,
            url,
            params,
            onSuccess: (result: string | Blob) => {
                if (onSuccessCb) onSuccessCb(result as string)
            },
            onProgress: (percent: number) => {
                if (onProgressCb) onProgressCb(percent)
            },
            onFail: onFailCb
                ? (error: string) => {
                      if (onFailCb) onFailCb(error)
                  }
                : null,
            onRemoved: (reason?: string) => {
                if (reason) onFailCb?.(reason)
            },
        })
    }

    const createNewRequest = (url: string, params: HttpRequestParams, callbacks: HttpCallbacks = {}): void => {
        const { onSuccess: onSuccessCb, onFail: onFailCb, onProgress: onProgressCb } = callbacks
        if (refuseWhileLost(onFailCb)) return
        const id = params.id ? params.id : generateUID()

        if (params.max != undefined) {
            const totalInQueue = localRequests.current.reduce((total, current) => {
                if (id == current) return total + 1
                else return total
            }, 0)
            if (totalInQueue >= params.max) return
        }
        localRequests.current = [...localRequests.current, id]
        addInQueue({
            id,
            url,
            params,
            onSuccess: (result: string | Blob) => {
                if (onSuccessCb) onSuccessCb(result as string)
                localRequests.current.splice(localRequests.current.indexOf(id), 1)
            },
            onProgress: (percent: number) => {
                if (onProgressCb) onProgressCb(percent)
            },
            onFail: (error: string) => {
                localRequests.current.splice(localRequests.current.indexOf(id), 1)
                if (onFailCb) onFailCb(error)
            },
            // else its place under "max" would stay taken: a polling command would never be sent again
            // And with a reason, whoever waits for the answer is told, or it would wait forever
            onRemoved: (reason?: string) => {
                localRequests.current.splice(localRequests.current.indexOf(id), 1)
                if (reason) onFailCb?.(reason)
            },
        })
    }

    const abortRequest = (id?: string): void => {
        if (id) {
            removeRequests(id)
        }
        const currentRequest = getCurrentRequest()
        if (currentRequest) {
            currentRequest.abort()
        } else {
            // Toaster no current request
        }
    }

    const processRequestsNow = (): void => {
        processRequests()
    }

    useHttpFn.createNewRequest = createNewRequest
    useHttpFn.createNewTopRequest = createNewTopRequest
    useHttpFn.cancelCommands = cancelCommands
    useHttpFn.removeRequests = removeRequests
    useHttpFn.abortRequest = abortRequest
    useHttpFn.removeAllRequests = removeAllRequests

    return {
        createNewRequest,
        processRequestsNow,
        createNewTopRequest,
        abortRequest,
        setKillOnUnmount,
    }
}

export { useHttpQueue, useHttpFn }
export type { HttpRequestParams, HttpCallbacks, HttpRequest, HttpQueueReturn, UseHttpFn }

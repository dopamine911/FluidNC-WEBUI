/*
 TargetContext.tsx - ESP3D WebUI context file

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
import type { VNode } from "preact"
import { Fragment } from "preact"
import { useRef } from "preact/hooks"
import { signal, type Signal } from "@preact/signals"
import { dispatchToExtensions, beautifyJSONString, isBusyState } from "../../../components/Helpers"
import { useDatasContext, useSettingsContextFn } from "../../../contexts"
import { processor } from "./processor"
import { noteActiveAlarm, noteAlarm, noteConnection, noteMessage, noteState, parseActiveAlarm } from "./homing"
import { updateJob, type Job } from "./jobProgress"
import { isVerboseOnly, lineKind } from "./stream"
import { eventsList, variablesList } from "."
import {
    isOk,
    isStatus,
    getStatus,
    isFullReport,
    isStates,
    getStates,
    isMessage,
    getMessage,
    isAlarm,
    getAlarm,
    isError,
    getError,
    isGcodeParameter,
    getGcodeParameter,
    isVersion,
    getVersion,
    isOptions,
    getOptions,
    isReset,
    isStreamingStatus,
    getStreamingStatus,
} from "./filters"
import {
    getAccessories,
    getOperatorMessage,
    isAlarmActive,
    isQuestion,
    keepOperatorMessage,
    type Accessories,
} from "./liveState"

const lastStatus: Record<string, any> = {}
const lastStates: Record<string, any> = {}
const lastPins: Record<string, any> = {}

/*
 * Local const
 *
 */
// The machine's state. One page talks to one machine, so these live outside the components
const positions = signal<Record<string, any>>({ x: "?", y: "?", z: "?" })
// As before the job: the file itself may give the place another name (G92, G10), and the reported work position then jumps
const positionsBeforeJob = signal<Record<string, any>>({})
const status = signal<{ state: string; [key: string]: any }>({ state: "?" })
const overrides = signal<Record<string, any>>({})
const pinsStates = signal<Record<string, any>>({})
const states = signal<Record<string, any>>({})
// actual feed and spindle speed from the status report's FS; states.feed_rate and states.spindle_speed
// are also set from [GC:], which has the programmed ones
const liveSpeeds = signal<{ feed?: string; spindle?: string }>({})
const streamStatus = signal<Record<string, any>>({})
const job = signal<Job | null | undefined>(undefined)
const message = signal<string | undefined>(undefined)
// when the last status report came (ms)
const lastReportAt = signal<number | undefined>(undefined)
// when the last command that may start something was sent (ms)
const lastCommandAt = signal<number | undefined>(undefined)
const accessories = signal<Accessories | undefined>(undefined)
const operatorMessage = signal<string | undefined>(undefined)
const alarmCode = signal(0)
const errorCode = signal(0)
const gcodeParameters = signal<Record<string, any>>({})
const grblVersion = signal<Record<string, any>>({})
const grblSettings = signal<Record<string, any>>({})

// Status reports repeat mostly the same values: with the old object kept, nothing is redrawn for them. An object
// that is changed in place later must be passed as a copy, or its changes go unnoticed
const update = <T,>(target: Signal<T>, value: T): void => {
    if (JSON.stringify(value) != JSON.stringify(target.peek())) target.value = value
}

let hasAlarm = false
const setStatus = (value: Record<string, any>): void => {
    hasAlarm = isAlarmActive(hasAlarm, value.state)
    update(status, value)
}

// Reading a property while a component renders subscribes that component to it, and to nothing else:
// "const { status } = useTargetContext()" is redrawn when the status changes, not when the position does
const machine = {
    get positions() {
        return positions.value
    },
    get positionsBeforeJob() {
        return positionsBeforeJob.value
    },
    get status() {
        return status.value
    },
    get overrides() {
        return overrides.value
    },
    get pinsStates() {
        return pinsStates.value
    },
    get states() {
        return states.value
    },
    get liveSpeeds() {
        return liveSpeeds.value
    },
    get streamStatus() {
        return streamStatus.value
    },
    get job() {
        return job.value
    },
    get message() {
        return message.value
    },
    get lastReportAt() {
        return lastReportAt.value
    },
    get lastCommandAt() {
        return lastCommandAt.value
    },
    get accessories() {
        return accessories.value
    },
    get operatorMessage() {
        return operatorMessage.value
    },
    get alarmCode() {
        return alarmCode.value
    },
    get errorCode() {
        return errorCode.value
    },
    get gcodeParameters() {
        return gcodeParameters.value
    },
    get grblVersion() {
        return grblVersion.value
    },
    get grblSettings() {
        return grblSettings.value
    },
    processData: (type: string, data: string, noecho?: boolean): boolean =>
        useTargetContextFn.processData(type, data, noecho),
}
const useTargetContext = () => machine
const useTargetContextFn: Record<string, any> = {}

useTargetContextFn.isStaId = (subsectionId: string, label: string, _fieldData: any) => {
    if (subsectionId == "sta" && label == "SSID") return true
    return false
}

interface TargetContextProviderProps {
    children: VNode | VNode[]
}

const TargetContextProvider = ({ children }: TargetContextProviderProps) => {
    const lastState = useRef<string | undefined>(undefined)
    const gcodeParametersRef = useRef({})
    const { terminal } = useDatasContext()
    const dataBuffer = useRef({
        stream: "",
        core: "",
        response: "",
        error: "",
        echo: "",
    })

    // Returns true if the data was a complete status report
    const dispatchInternally = (type: string, data: string): boolean => {
        let isReport = false
        //files
        processor.handle(type, data)
        //sensors
        //status
        if (type == "core" && data == "ESP800") {
            if (useSettingsContextFn.getValue("Axisletters")) {
                if (positions.peek().x == "?") {
                    update(
                        positions,
                        useSettingsContextFn
                            .getValue("Axisletters")
                            .split("")
                            .reduce((acc: Record<string, string>, letter: string) => {
                                acc[letter.toLowerCase()] = "?"
                                return acc
                            }, {})
                    )
                }
            }
        }
        if (type === "stream") {
            if (isOk(data)) {
                //just ignore this one so we can continue
            } else if (isStatus(data)) {
                //status
                const response = getStatus(data)
                //For Pn we need to keep the last value to keep trace the pin is detected or not,
                //so we can display the pin icon when disabled even no data is received
                if (Object.keys(lastPins).length > 0 || Object.keys(response.pn).length > 0) {
                    Object.keys(response.pn).forEach((key) => {
                        lastPins[key] = response.pn[key]
                    })
                    Object.keys(lastPins).forEach((key) => {
                        if (!response.pn[key]) {
                            lastPins[key] = false
                        }
                    })
                }
                update(pinsStates, { ...lastPins })
                if (response.positions) {
                    update(positions, response.positions)
                    const names = ["x", "y", "z", "a", "b", "c", "wx", "wy", "wz", "wa", "wb", "wc"]
                    names.forEach((element) => {
                        let name = `#pos_${element}#`
                        variablesList.addCommand({
                            name: name,
                            value: parseFloat(response.positions[element] ? response.positions[element] : 0),
                        })
                    })
                }
                lastReportAt.value = Date.now()
                if (response.status) {
                    setStatus(response.status)
                    noteState(response.status.state)
                    if (response.status.state == "Door") eventsList.emit("door", data)
                    if ((lastStatus as any).current !== response.status) {
                        ;(lastStatus as any).current = response.status
                        if (!(
                            response.status.state == "Alarm" ||
                            response.status.state == "Idle" ||
                            response.status.state == "Sleep"
                        ))
                            message.value = ""
                        if (!(response.status.state == "Alarm" || response.status.state == "Error")) {
                            alarmCode.value = 0
                            errorCode.value = 0
                        }
                    }
                }
                if (response.ov) {
                    update(overrides, response.ov)
                }
                const running = getAccessories(response)
                if (running) update(accessories, running)
                const { state } = response.status
                operatorMessage.value = keepOperatorMessage(
                    operatorMessage.peek(),
                    lastState.current,
                    state,
                    Boolean(response.sd.name)
                )
                lastState.current = state
                if (response.f) {
                    //Update state accordingly
                    if (!(lastStates as any).current) (lastStates as any).current = {}
                    if (typeof response.f.value != "undefined")
                        (lastStates as any).current.feed_rate = {
                            value: response.f.value,
                        }
                    if (typeof response.rpm.value != "undefined")
                        (lastStates as any).current.spindle_speed = {
                            value: response.rpm.value,
                        }
                    update(states, { ...(lastStates as any).current })
                    if (response.f.value != undefined)
                        update(liveSpeeds, { feed: response.f.value, spindle: response.rpm.value })
                }
                if (response.sd) {
                    update(streamStatus, response.sd)
                    job.value = updateJob(job.peek(), response.sd, response.status.state, Date.now())
                    // only now: the first report of a job may already have the new zero
                    if (!job.peek() && response.positions) update(positionsBeforeJob, response.positions)
                }
                //more to set+
                //....
                isReport = isFullReport(data)
            }
            //ALARM
            if (isAlarm(data)) {
                const response = getAlarm(data)
                noteAlarm(response as number, isBusyState(status.peek().state) || Boolean(job.peek()))
                alarmCode.value = response as number
                errorCode.value = 0
                message.value = ""
                setStatus({ state: "Alarm" })
                eventsList.emit("alarm", data)
            }

            //error
            if (isError(data)) {
                const response = getError(data)
                errorCode.value = response as number
                alarmCode.value = 0
                message.value = ""
                setStatus({ state: "Error" })
                eventsList.emit("error", data)
            }
            //prefiltering
            if (data[0] === "[") {
                if (isStates(data)) {
                    ;(lastStates as any).current = getStates(data)
                    update(states, { ...(lastStates as any).current })
                }

                if (isMessage(data)) {
                    const response = getMessage(data)
                    message.value = response as string
                    noteMessage(response as string)
                    const text = getOperatorMessage(response as string)
                    if (text) operatorMessage.value = text
                }
                if (isGcodeParameter(data)) {
                    const response = getGcodeParameter(data)
                    if (response) {
                        ;(gcodeParametersRef.current as any)[response.code] = {
                            data: [...response.data],
                        }
                        if (typeof response.success !== "undefined") {
                            ;(gcodeParametersRef.current as any)[response.code].success = response.success
                        }
                        if ((gcodeParametersRef.current as any).PRB) {
                            //the PRB is x y z even
                            //TODO:
                            //should use the xyzabc or xyzabcuv or xyzuvw instead
                            const defaultletters = "xyzabc"
                            const definedletters = useSettingsContextFn.getValue("Axisletters")
                            const letterslist =
                                definedletters && typeof definedletters === "string"
                                    ? definedletters.toLowerCase().split("")
                                    : defaultletters.split("")
                            ;(gcodeParametersRef.current as any).PRB.data.forEach((value: string, index: number) => {
                                let name = `#prb_${letterslist[index]}#`
                                variablesList.addCommand({
                                    name: name,
                                    value: parseFloat(value),
                                })
                            })
                        }
                        gcodeParameters.value = { ...gcodeParametersRef.current }
                        if (response.code == "PRB") eventsList.emit("probe", response.success)
                    }
                }
                if (isVersion(data)) {
                    const response = getVersion(data)
                    if (response) grblVersion.value = response
                }
                if (isOptions(data)) {
                    const response = getOptions(data)
                    if (response) grblSettings.value = response
                }
            }
            if (isReset(data)) {
                eventsList.emit("reset", data)
                // a reset aborts the job; without this the next one could be taken for a file it called (#89)
                job.value = job.peek() && null
                operatorMessage.value = undefined
            }
        }
        if (type === "response") {
            //check if the response is a command answer
            if (data[0] === "{") {
                if (isStreamingStatus(data)) {
                    update(streamStatus, getStreamingStatus(data))
                }
            }
        }
        //etc...
        return isReport
    }
    // content: what the terminal shows, if not the data itself
    const addLine = (type: string, data: string, content = data) =>
        terminal.add({ type, content, isverboseOnly: isVerboseOnly(type, data), kind: lineKind(data) })

    const processData = (type: string, data: string, noecho = false): boolean => {
        let hasReport = false
        if (data.length > 0) {
            // the queue echoes each command when it is sent
            if (type == "echo" && !isQuestion(data)) lastCommandAt.value = Date.now()
            if (type == "stream") {
                //TODO
                //need to handle \r \n and even not having some
                //this will split by char
                data.split("").forEach((element) => {
                    if (element == "\n" || element == "\r") {
                        if ((dataBuffer.current as any)[type].length > 0) {
                            const line: string = (dataBuffer.current as any)[type]
                            if (dispatchInternally(type, line)) hasReport = true
                            //format the output if needed
                            const formatted = line.startsWith("{") ? beautifyJSONString(line) : "error"
                            addLine(type, line, formatted == "error" ? line : formatted)

                            ;(dataBuffer.current as any)[type] = ""
                        }
                    } else {
                        ;(dataBuffer.current as any)[type] += element
                    }
                })
            } else if (type == "response") {
                //ignore such answer unless need to check response
                //this response is to workaround some response lost when no response
                if (data.startsWith("ESP3D says:")) return false
                dispatchInternally(type, data)
                //format the output if needed
                if (data.startsWith("{")) {
                    const newbuffer = beautifyJSONString(data)
                    if (newbuffer == "error") addLine(type, data)
                    else if (!noecho) addLine(type, data, newbuffer)
                } else if (!noecho) addLine(type, data)
            } else {
                if (type != "core") addLine(type, data)
                dispatchInternally(type, data)
            }
            dispatchToExtensions(type, data)
        }
        return hasReport
    }

    useTargetContextFn.processData = processData
    useTargetContextFn.startConnection = () => {
        // the rest of a line cut off by a loss does not come
        dataBuffer.current.stream = ""
        noteConnection()
        // the machine may have restarted, and be in another alarm now
        alarmCode.value = 0
    }
    // The answer to "$A", for an alarm that the page was not told
    useTargetContextFn.noteActiveAlarm = (answer: string) => {
        noteActiveAlarm(answer)
        const code = parseActiveAlarm(answer)
        // it may have ended, or been reported, in the meantime
        if (code && status.peek().state == "Alarm" && alarmCode.peek() == 0) alarmCode.value = code
    }
    // a job reports Idle while it dwells
    useTargetContextFn.isIdle = () => status.peek().state == "Idle" && !job.peek()
    useTargetContextFn.hasAlarm = () => hasAlarm
    useTargetContextFn.isBusy = () => isBusyState(status.peek().state) || Boolean(job.peek())

    return <Fragment>{children}</Fragment>
}

export { TargetContextProvider, useTargetContext, useTargetContextFn }

/*
 filters.ts - ESP3D WebUI helper file

 Copyright (c) 2020 Luc Lebosse. All rights reserved.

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
import { useSettingsContextFn } from "../../../contexts"
import { gcode_parser_modes } from "./gcode_parser_modes"

/*
 * Local variables
 */
let wpos: string[] = []
let mpos: string[] = []
let wcos: string[] = ["0", "0", "0"]

// A named group that is not optional in its pattern always holds a string once exec() matched.
// Throws if a pattern is changed to make the group optional (TypeScript cannot see that).
const group = (match: RegExpExecArray, name: string): string => {
    const value = match.groups?.[name]
    if (value === undefined) throw new Error(`regex group "${name}" did not match`)
    return value
}

// Decimal places of a reported coordinate: "12.345" → 3, "12" → 0 (used to throw, losing the whole report).
const decimals = (value: string | undefined): number => value?.split(".")[1]?.length ?? 0

////////////////////////////////////////////////////////
//
// ok acknowledge
const isOk = (str: string): boolean => {
    if (str == "ok") {
        return true
    }
    return false
}

////////////////////////////////////////////////////////
//
// Status format is : <...>

const isStatus = (str: string): boolean => {
    const status_patern = /<?(.*)>/
    return status_patern.test(str)
}

interface StatusResponse {
    positions: Record<string, any>
    status: Record<string, any>
    ov: Record<string, any> | null
    pn: Record<string, any>
    a: Record<string, any>
    ln: Record<string, any>
    f: Record<string, any>
    rpm: Record<string, any>
    bf: Record<string, any>
    sd: Record<string, any>
}

// A whole report, not the rest of one or two run together: with a state and a position. getStatus() cannot tell, it fills
// in the position of the report before
const isFullReport = (str: string): boolean => /^<[a-z]+(:\d+)?\|[MW]Pos:[^<>]+>$/i.test(str)

const getStatus = (str: string): StatusResponse => {
    const res: StatusResponse = {
        positions: {},
        status: {},
        ov: {},
        pn: {},
        a: {},
        ln: {},
        f: {},
        rpm: {},
        bf: {},
        sd: {},
    }
    const mpos_pattern = /\|MPos:(?<mpos>[^|>]+)/i
    const wpos_pattern = /\|WPos:(?<wpos>[^|>]+)/i
    const WCO_pattern = /\|WCO:(?<wco>[^|>]+)/i
    const status_pattern = /<(?<state>[^:|]+):*(?<code>[^|:]*)\|/i
    const ov_patern = /\|Ov:(?<ov>[^|>]+)/i
    const pn_patern = /\|Pn:(?<pn>[^|>]+)/i
    const fs_patern = /\|Fs:(?<fs>[^|>]+)/i
    const a_patern = /\|A:(?<a>[^|>]+)/i
    const bf_patern = /\|Bf:(?<bf>[^|>]+)/i
    const f_patern = /\|F:(?<f>[^|>]+)/i
    const ln_patern = /\|Ln:(?<ln>[^|>]+)/i
    const sd_stream = /SD:(?<sd>[^|>]+)/i
    let result: RegExpExecArray | null = null

    //running file: "SD:12.34,/sd/a.nc" while it is read, "SD: a.nc: Sent" after its last line
    if ((result = sd_stream.exec(str)) !== null) {
        const sd = group(result, "sd")
        const comma = sd.indexOf(",")
        res.sd.type = "SD"
        if (sd.endsWith(": Sent")) {
            res.sd.sent = true
            res.sd.name = sd.slice(0, -": Sent".length).trim()
        } else {
            res.sd.status = "processing"
            res.sd.processed = comma < 0 ? sd : sd.slice(0, comma)
            // everything after the first comma: a file name may contain commas
            res.sd.name = comma < 0 ? undefined : sd.slice(comma + 1)
        }
    } else if (/\|(?=[|>])/.test(str)) {
        //an empty field: a macro or file was just opened, and none of its lines is read yet
        res.sd.type = "SD"
        res.sd.status = "starting"
    }
    //buffer state
    if ((result = bf_patern.exec(str)) !== null) {
        const r = group(result, "bf").split(",")
        res.bf.blocks = r[0]
        res.bf.bytes = r[1]
    }
    //line number
    if ((result = ln_patern.exec(str)) !== null) {
        res.ln.value = group(result, "ln")
    }
    //feed rate and speed
    if ((result = fs_patern.exec(str)) !== null) {
        const r = group(result, "fs").split(",")
        res.f.value = r[0]
        res.rpm.value = r[1]
    }
    //feed rate
    if ((result = f_patern.exec(str)) !== null) {
        res.f.value = group(result, "f")
    }
    //set each flag to a variable
    if ((result = a_patern.exec(str)) !== null) {
        res.a = group(result, "a")
            .split("")
            .reduce(
                (acc, cur) => {
                    acc[cur] = true
                    return acc
                },
                {} as Record<string, boolean>
            )
    }
    //set each flag to a variable
    if ((result = pn_patern.exec(str)) !== null) {
        res.pn = group(result, "pn")
            .split("")
            .reduce(
                (acc, cur) => {
                    acc[cur] = true
                    return acc
                },
                {} as Record<string, boolean>
            )
    }
    //extract status and optional message code
    if ((result = status_pattern.exec(str)) !== null) {
        res.status.state = group(result, "state")
        res.status.code = group(result, "code")
    }
    //extract override values
    if ((result = ov_patern.exec(str)) !== null) {
        const ov = group(result, "ov").split(",")
        res.ov = { feed: ov[0], rapid: ov[1], spindle: ov[2] }
    } else {
        res.ov = null
    }
    //extract positions
    //MPos
    if ((result = mpos_pattern.exec(str)) !== null) {
        try {
            const mpos_array = group(result, "mpos").split(",")
            if ((result = WCO_pattern.exec(str)) !== null) {
                try {
                    wcos = group(result, "wco").split(",")
                } catch (e) {
                    console.error(e)
                }
            }

            const precision = decimals(mpos_array[0])
            mpos = mpos_array.map((e) => parseFloat(e).toFixed(precision).toString())

            //Update Work coordinates (an axis missing from MPos gives NaN, as before)
            try {
                wpos = wcos.map((e, index) =>
                    (parseFloat(mpos[index] ?? "NaN") - parseFloat(e)).toFixed(precision).toString()
                )
            } catch (e) {
                console.error(e)
            }
        } catch (e) {
            console.error(e)
        }
    }
    //WPos
    if ((result = wpos_pattern.exec(str)) !== null) {
        try {
            const wpos_array = group(result, "wpos").split(",")
            const precision = decimals(wpos_array[0])
            wpos = wpos_array.map((e) => parseFloat(e).toFixed(precision).toString())

            //Work coordinates
            if ((result = WCO_pattern.exec(str)) !== null) {
                try {
                    const mpos_array = group(result, "wco").split(",")
                    // an axis missing from WPos gives NaN, as before
                    mpos = mpos_array.map((e, index) =>
                        (parseFloat(wpos[index] ?? "NaN") + parseFloat(e)).toFixed(precision).toString()
                    )
                } catch (e) {
                    console.error(e)
                }
            }
        } catch (e) {
            console.error(e)
        }
    }
    //export positions
    const defaultletters = "xyzabc"
    const definedletters = useSettingsContextFn.getValue("Axisletters")
    const letterslist = definedletters ? definedletters.toLowerCase().split("") : defaultletters.split("")
    letterslist.forEach((letter: string, index: number) => {
        res.positions[letter] = index < mpos.length ? mpos[index] : undefined
        res.positions[`w${letter}`] = index < wpos.length ? wpos[index] : undefined
    })
    return res
}

////////////////////////////////////////////////////////
//
// States format is :  [GC:G0 G54 G17 G21 G90 G94 M5 M9 T0 F0.0 S0]

const isStates = (str: string): boolean => {
    const reg_search = /\[GC:.*\]/g
    return reg_search.test(str)
}

// Parser state words that carry a number: F1000 → feed_rate 1000
const valueWords: Record<string, string> = { F: "feed_rate", S: "spindle_speed", T: "active_tool" }

const getStates = (str: string): Record<string, any> => {
    let res: Record<string, any> = {}
    let result: RegExpExecArray | null = null
    const reg_search = /\[GC:(?<states>.*)\]/g
    if ((result = reg_search.exec(str)) !== null) {
        res = group(result, "states")
            .split(" ")
            .reduce(
                (acc, cur) => {
                    const word = valueWords[cur.charAt(0)]
                    if (word) {
                        acc[word] = { value: parseFloat(cur.substring(1)) }
                    } else {
                        // "G51:5" → "G51"; split always returns at least one item
                        const [el = ""] = cur.split(":")
                        gcode_parser_modes.forEach((mode) => {
                            if ("values" in mode && mode.values && mode.values.includes(el)) {
                                acc[mode.id] = { value: cur }
                            }
                        })
                    }
                    return acc
                },
                {} as Record<string, any>
            )
    }
    return res
}

////////////////////////////////////////////////////////
//
// Message format is :  [MSG:MSG_TEXT]

const isMessage = (str: string): boolean => {
    const reg_search = /\[MSG:.*\]/g
    return reg_search.test(str)
}

const getMessage = (str: string): string | null => {
    let result: RegExpExecArray | null = null
    const reg_search = /\[MSG:(?<msg>.*)\]/g
    if ((result = reg_search.exec(str)) !== null) {
        return group(result, "msg")
    }
    return result
}

////////////////////////////////////////////////////////
//
// error format is :  error:error_CODE

const isError = (str: string): boolean => {
    const reg_search = /error:[0-9]+/g
    return reg_search.test(str)
}

const getError = (str: string): number | null => {
    let result: RegExpExecArray | null = null
    const reg_search = /error:(?<code>.*)/g
    if ((result = reg_search.exec(str)) !== null) {
        return parseInt(group(result, "code"))
    }
    return result
}

////////////////////////////////////////////////////////
//
// ALARM format is :  ALARM:ALARM_CODE

const isAlarm = (str: string): boolean => {
    const reg_search = /ALARM:[0-9]+/g
    return reg_search.test(str)
}

const getAlarm = (str: string): number | null => {
    let result: RegExpExecArray | null = null
    const reg_search = /ALARM:(?<code>.*)/g
    if ((result = reg_search.exec(str)) !== null) {
        return parseInt(group(result, "code"))
    }
    return result
}

////////////////////////////////////////////////////////
//
//  gcode parameters $# output format is : [G54:], [G55:], [G56:], [G57:], [G58:], [G59:], [G28:], [G30:], [G92:], [TLO:], and [PRB:]

const isGcodeParameter = (str: string): boolean => {
    const reg_search = /\[(G54|G55|G56|G57|G58|G59|G28|G30|G92|TLO|PRB):.+\]/g
    return reg_search.test(str)
}

interface GcodeParameter {
    code: string
    data: string[]
    success?: boolean
}

const getGcodeParameter = (str: string): GcodeParameter | null => {
    let result: RegExpExecArray | null = null
    const reg_search = /\[(?<code>G54|G55|G56|G57|G58|G59|G28|G30|G92|TLO|PRB):(?<data>.+)\]/g
    if ((result = reg_search.exec(str)) !== null) {
        const [values = "", success] = group(result, "data").split(":")
        let gcodeParam: GcodeParameter = { code: group(result, "code"), data: values.split(",") }
        if (success !== undefined) {
            gcodeParam.success = success == "1"
        }
        return gcodeParam
    }
    return result
}

////////////////////////////////////////////////////////
//
// Version format is :  [VER:VERSION:xxx]

const isVersion = (str: string): boolean => {
    const reg_search = /\[VER:.+\]/g
    return reg_search.test(str)
}

interface VersionInfo {
    value: string
    string: string
}

const getVersion = (str: string): VersionInfo | null => {
    let result: RegExpExecArray | null = null
    const reg_search = /\[VER:(?<version>[^:]+):(?<string>.*)\]/g
    if ((result = reg_search.exec(str)) !== null) {
        return { value: group(result, "version"), string: group(result, "string") }
    }
    return result
}

////////////////////////////////////////////////////////
//
// OPT format is :  [OPT:,15,128]

const isOptions = (str: string): boolean => {
    const reg_search = /\[OPT:.+\]/g
    return reg_search.test(str)
}

interface OptionsInfo {
    options: string[]
    // Missing when the controller sends only the option letters ("[OPT:VZ]")
    blockBufffer: string | undefined
    rxBuffer: string | undefined
}

const getOptions = (str: string): OptionsInfo | null => {
    let result: RegExpExecArray | null = null
    const reg_search = /\[OPT:(?<data>.+)\]/g
    if ((result = reg_search.exec(str)) !== null) {
        const [letters = "", blockBufffer, rxBuffer] = group(result, "data").split(",")

        return {
            options: letters.split(""),
            blockBufffer,
            rxBuffer,
        }
    }
    return null
}

////////////////////////////////////////////////////////
//
// Sensor format is : SENSOR:SENSOR_DATA]

const isSensor = (str: string): boolean => {
    return str.startsWith("SENSOR:")
}

interface SensorData {
    value: string
    unit: string
}

const getSensor = (str: string): SensorData[] => {
    const result: SensorData[] = []
    const data = ` ${str.substring(7)}`
    let res: RegExpExecArray | null = null
    const reg_search = /\s(?<value>[^[]+)\[(?<unit>[^\]]+)\]/g
    while ((res = reg_search.exec(data))) {
        result.push({
            value: group(res, "value"),
            unit: group(res, "unit"),
        })
    }
    return result
}

////////////////////////////////////////////////////////
//
// Reset: the greeting the controller prints when it starts or after Ctrl-X.
// FluidNC's default ($Start/Message): Grbl 4.1 [FluidNC v4.1.1 (main-5ab6bc50) (wifi) '$' for help]
// Classic Grbl:                       Grbl 1.1h ['$' for help]
// A custom $Start/Message without "Grbl <version> [... '$' for help]" is not detected.
const isReset = (str: string): boolean => {
    return /^Grbl\s\S+\s\[.*'\$'\sfor\shelp\]/.test(str)
}

////////////////////////////////////////////////////////
//
// Streaming status
const isStreamingStatus = (str: string): boolean => {
    try {
        const res = JSON.parse(str)
        if (res.cmd == "701" && typeof res.data != "undefined") return true
        return false
    } catch {
        return false
    }
}

const getStreamingStatus = (str: string): Record<string, any> => {
    const res = JSON.parse(str)
    if (res.data.status) return res.data
    return { status: res.data }
}

export {
    isOk,
    isStatus,
    getStatus,
    isFullReport,
    isStates,
    getStates,
    isMessage,
    getMessage,
    isSensor,
    getSensor,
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
}

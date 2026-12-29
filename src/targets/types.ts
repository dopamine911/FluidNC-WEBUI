/*
 types.ts - TypeScript type definitions for Target contexts

 Copyright (c) 2025 Mike Melancon. All rights reserved.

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

import type { Job } from "./CNC/FluidNC/jobProgress"
import type { Accessories } from "./CNC/FluidNC/liveState"

// Type definitions for Target Context
export interface TargetContextFn {
    isStaId: (subsectionId: string, label: string, fieldData: any) => boolean
    // true if the data completed a status report
    processData: (type: string, data: any) => boolean
    // a new socket is open
    startConnection: () => void
    isIdle: () => boolean
    // also while a safety door hides the alarm
    hasAlarm: () => boolean
    isBusy: () => boolean
    [key: string]: any
}

export interface Positions {
    [axis: string]: string | number
}

export interface Status {
    state?: string
    status?: {
        machinetype?: string
        [key: string]: any
    }
    [key: string]: any
}

export interface StreamStatus {
    [key: string]: any
}

export interface TargetContextValue {
    // the running job; null = none, undefined = no status report yet
    job: Job | null | undefined
    positions: Positions
    status: Status
    message?: string | null
    // what really runs; undefined until the first report that says so
    accessories?: Accessories
    // the program's (MSG, ...) text while the machine waits for the operator
    operatorMessage?: string
    // when the last status report came (ms)
    lastReportAt?: number
    // when the last command that may start something was sent (ms)
    lastCommandAt?: number
    alarmCode: number
    errorCode: number
    streamStatus: StreamStatus
    [key: string]: any
}

// Re-export for backward compatibility
export type { TargetContextFn as UseTargetContextFn }

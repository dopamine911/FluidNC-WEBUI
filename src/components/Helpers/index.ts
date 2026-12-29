/*
 index.ts - ESP3D WebUI helpers file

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
import { espHttpURL, uiBase, uiURL, deviceURL, getCookie, isLimitedEnvironment } from "./http"
import { getBrowserTime } from "./time"
import { copyText } from "./clipboard"
import { compareVersions, versionNumber } from "./versions"
import {
    applyTheme,
    chooseTheme,
    themeOverride,
    knownTheme,
    clearThemeOverride,
    isDarkPage,
    toggleThemeOverride,
} from "./theme"
import { isBusyState, stateBadgeClass, stateFillClass } from "./machineState"
import { buttonStateClass } from "./buttonState"
import {
    createComponent,
    disableUI,
    generateUID,
    columnClass,
    tableClass,
    generateDependIds,
    connectionDepend,
    checkDependencies,
} from "./components"
import {
    beautifyJSONString,
    capitalize,
    hslToHex,
    formatFileSizeToString,
    formatStatus,
    compareStrings,
    replaceVariables,
    isFloat,
} from "./strings"
import { limitArr, mergeJSON, removeEntriesByIDs, addObjectItem, removeObjectItem, BitsArray } from "./arrays"
import {
    dispatchToExtensions,
    isFromExtension,
    isFullscreenActive,
    isFullscreenSupported,
    getFullscreenElement,
    invalidateIframeCache,
} from "./html"
import { parseFilesList, sortedFilesList, sortFiles } from "./filters"
import { useStoredState } from "./storedState"
import { isRealtime, isStop, parseConfigMacros, runsAtOnce, splitCommands, startsSomething } from "./macros"
import { completeCommand, matches, parseCommands, searchPattern, splitMatches, trimLines } from "./console"

export {
    copyText,
    compareVersions,
    versionNumber,
    beautifyJSONString,
    capitalize,
    replaceVariables,
    compareStrings,
    createComponent,
    disableUI,
    dispatchToExtensions,
    isFromExtension,
    invalidateIframeCache,
    isFullscreenActive,
    isFullscreenSupported,
    getFullscreenElement,
    espHttpURL,
    uiBase,
    uiURL,
    deviceURL,
    formatStatus,
    generateUID,
    getBrowserTime,
    applyTheme,
    chooseTheme,
    themeOverride,
    knownTheme,
    clearThemeOverride,
    isDarkPage,
    toggleThemeOverride,
    isBusyState,
    stateBadgeClass,
    stateFillClass,
    columnClass,
    tableClass,
    generateDependIds,
    connectionDepend,
    checkDependencies,
    getCookie,
    hslToHex,
    isLimitedEnvironment,
    limitArr,
    mergeJSON,
    formatFileSizeToString,
    removeEntriesByIDs,
    sortedFilesList,
    addObjectItem,
    removeObjectItem,
    isFloat,
    BitsArray,
    useStoredState,
    isRealtime,
    isStop,
    startsSomething,
    runsAtOnce,
    parseConfigMacros,
    splitCommands,
    parseFilesList,
    sortFiles,
    completeCommand,
    matches,
    parseCommands,
    searchPattern,
    splitMatches,
    trimLines,
    buttonStateClass,
}

// Re-export types
export type { CreateComponentProps, ClassModifier, DependItem } from "./components"
export type { Variable } from "./strings"
export type { BitsArrayType, HasId } from "./arrays"
export type { IframeCache, MessageData } from "./html"
export type { FileEntry } from "./filters"
export type { CommandInfo, ConsoleLine } from "./console"
export type { ConfigMacro } from "./macros"
export type { ButtonState } from "./buttonState"

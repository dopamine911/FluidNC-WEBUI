/*
 Terminal.js - ESP3D WebUI component file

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
 The dashboard card and the Terminal page (src/pages/terminal) show the same view (#54): command line with
 history (Up/Down) and completion of $ commands (Tab), and the output. The options are the same in both; the
 page adds a filter and a search.
*/
import type { TargetedKeyboardEvent, TargetedEvent, FunctionalComponent, VNode } from "preact"
import { Fragment } from "preact"
import { useEffect, useMemo, useRef, useState } from "preact/hooks"
import { T } from "../Translations"
import { PanelCard } from "./Card"
import { DeleteIcon, NextIcon, PreviousIcon, SearchIcon, SendIcon, TerminalIcon } from "../Icons"
import { useUiContext, useDatasContext, useUiContextFn } from "../../contexts"
import { useTargetContext, variablesList } from "../../targets"
import { useHttpQueue, useTargetCommands } from "../../hooks"
import {
    completeCommand,
    matches,
    parseCommands,
    replaceVariables,
    searchPattern,
    splitMatches,
    uiURL,
    useStoredState,
} from "../Helpers"
import type { CommandInfo, ConsoleLine } from "../Helpers"

// output box: scrolls vertically, small wrapped text the user can select. relative: line positions count from it
const outputBoxClass =
    "relative flex flex-col flex-auto p-[5px] overflow-x-hidden overflow-y-scroll border border-base-300 rounded-sm text-sm whitespace-pre-wrap break-all select-text"
// in a card: fixed 300px high
const outputClass = `${outputBoxClass} h-[300px] in-[.fills-full-screen]:min-h-24 min-h-[300px] m-2 mb-0 bg-base-200 border-0 rounded-field font-mono`
const pageOutputClass = `${outputBoxClass} min-h-0 p-3 border-0 font-mono`
// one output line
const lineClass = "my-0 mx-[5px] whitespace-pre-wrap break-all"
// colour of a line (or of its tag) by message type
const typeClass = {
    echo: "text-primary",
    error: "text-error font-bold",
    warning: "text-warning font-bold",
    info: "text-success font-bold",
}
// coloured word at the start of a line: "<Hold:0|…", "[MSG:ERR: …"
const lineTag = /^([<[])(Hold|Door|Alarm|MSG:ERR|MSG:WARN|MSG:INFO)/
const tagClass: Record<string, string> = {
    "MSG:ERR": typeClass.error,
    "MSG:INFO": typeClass.info,
}

const wholeLineClass = ({ type, content }: ConsoleLine): string => {
    if (type == "echo") return typeClass.echo
    if (type == "error") return typeClass.error
    if (type != "stream") return ""
    if (content.startsWith("error:")) return typeClass.error
    if (content.startsWith("ALARM:")) return typeClass.error
    return /^(Hold|Door):/.test(content) ? typeClass.warning : ""
}

interface TerminalOptions {
    hideOk: boolean
    hideStatus: boolean
    inputAtBottom: boolean
    // lines with this are hidden on the Terminal page
    hideText: string
}

// status reports come every second or two and bury the answers; how many lines are hidden is always shown
const defaultOptions: TerminalOptions = { hideOk: false, hideStatus: true, inputAtBottom: true, hideText: "" }

// The options and their switches: the card shows them as a menu, the page as checkboxes. Verbose mode and
// autoscroll start from the Interface settings, the others are kept in this browser
const useTerminalOptions = () => {
    const { uisettings } = useUiContext()
    const { terminal } = useDatasContext()
    if (terminal.isVerbose.current == undefined) terminal.isVerbose.current = uisettings.getValue("verbose")
    if (terminal.isAutoScroll.current == undefined) terminal.isAutoScroll.current = uisettings.getValue("autoscroll")
    if (terminal.maxTerminalMessages.current == undefined)
        terminal.maxTerminalMessages.current = uisettings.getValue("MaxTerminalMessages") || 400
    const [isVerbose, setIsVerbose] = useState<boolean | undefined>(terminal.isVerbose.current)
    const [isAutoScroll, setIsAutoScroll] = useState<boolean>(terminal.isAutoScroll.current)
    const [isPaused, setIsPaused] = useState<boolean>(Boolean(terminal.isAutoScrollPaused.current))
    const [stored, setStored] = useStoredState<TerminalOptions>("terminalOptions", defaultOptions)

    // paused: scrolled up, until the end is in view again
    const pause = (paused: boolean): void => {
        terminal.isAutoScrollPaused.current = paused
        setIsPaused(paused)
    }
    const change = (changes: Partial<TerminalOptions>): void => setStored((prev) => ({ ...prev, ...changes }))

    const toggles = [
        {
            label: "S76",
            checked: Boolean(isVerbose),
            toggle: () => {
                terminal.isVerbose.current = !isVerbose
                setIsVerbose(!isVerbose)
            },
        },
        { label: "S248", checked: stored.hideOk, toggle: () => change({ hideOk: !stored.hideOk }) },
        { label: "S249", checked: stored.hideStatus, toggle: () => change({ hideStatus: !stored.hideStatus }) },
        {
            label: "S77",
            // while paused nothing scrolls: no tick, and the first click goes on scrolling
            checked: isAutoScroll && !isPaused,
            toggle: () => {
                if (!isPaused) {
                    terminal.isAutoScroll.current = !isAutoScroll
                    setIsAutoScroll(!isAutoScroll)
                }
                pause(false)
            },
        },
        {
            label: "S250",
            checked: stored.inputAtBottom,
            toggle: () => change({ inputAtBottom: !stored.inputAtBottom }),
        },
    ].map((option) => ({
        ...option,
        toggle: () => {
            useUiContextFn.haptic()
            option.toggle()
        },
    }))

    const clear = (): void => {
        useUiContextFn.haptic()
        terminal.clear()
    }

    // the card does not use the hide text, so it is kept there
    const showAll = (page: boolean): void => {
        useUiContextFn.haptic()
        terminal.isVerbose.current = true
        setIsVerbose(true)
        change({ hideOk: false, hideStatus: false, ...(page ? { hideText: "" } : {}) })
    }

    return { ...stored, isVerbose, isAutoScroll, isPaused, pause, change, toggles, clear, showAll }
}

// FluidNC's commands, asked for at the first Tab
let commandList: CommandInfo[] = []

// page: the larger one of the Terminal page
const CommandLine: FunctionalComponent<{ atBottom: boolean; page: boolean }> = ({ atBottom, page }) => {
    const { terminal } = useDatasContext()
    const { processData } = useTargetContext()
    const { targetCommands } = useTargetCommands()
    const { createNewRequest } = useHttpQueue()
    const inputRef = useRef<HTMLInputElement | null>(null)
    // how far back in the history: 0 = the command being typed, 1 = the last one sent
    const historySteps = useRef<number>(0)
    // undefined = no list open, null = the command list could not be read
    const [suggestions, setSuggestions] = useState<ReturnType<typeof completeCommand>["found"] | null | undefined>()

    const setInput = (value: string): void => {
        terminal.input.current = value
        if (inputRef.current) inputRef.current.value = value
    }

    const showHistory = (steps: number): void => {
        const { inputHistory } = terminal
        if (steps > inputHistory.length) return
        historySteps.current = Math.max(steps, 0)
        setInput(steps > 0 ? (inputHistory[inputHistory.length - steps] ?? "") : "")
        setSuggestions(undefined)
    }

    const complete = (): void => {
        const { value, found } = completeCommand(terminal.input.current ?? "", commandList)
        setInput(value)
        setSuggestions(found.length > 1 ? found : undefined)
    }

    const onTab = (): void => {
        if (commandList.length > 0) {
            complete()
            return
        }
        // "plain": the answer comes in the response, not in the terminal
        createNewRequest(
            uiURL("command", { plain: "$CMD" }),
            { method: "GET", id: "commandList", max: 1 },
            {
                onSuccess: (answer: string) => {
                    commandList = parseCommands(answer)
                    complete()
                },
                onFail: () => setSuggestions(null),
            }
        )
    }

    const onSend = () => {
        useUiContextFn.haptic()
        inputRef.current?.focus()
        const cmd = (terminal.input.current ?? "").trim()
        if (cmd.length > 0 || variablesList.allowEmptyLine) {
            if (cmd.length > 0 && terminal.inputHistory[terminal.inputHistory.length - 1] != cmd) {
                terminal.addInputHistory(cmd)
            }
            // echo here to prevent verbose mode from filtering out
            // polling commands and whatnot.  If the user sends it
            // explicitly, we want to echo it.
            processData("echo", replaceVariables(variablesList.commands, cmd, true))
            // echo:false because it was echoed above
            targetCommands(cmd, null, { echo: false })
        }
        historySteps.current = 0
        setInput("")
        setSuggestions(undefined)
    }

    const onKeyDown = (e: TargetedKeyboardEvent<HTMLInputElement>) => {
        // Tab moves on as usual unless a $ command is being typed
        if (e.key == "Tab" && !e.shiftKey && /^\$[^\s=]*$/.test(e.currentTarget.value)) {
            e.preventDefault()
            onTab()
        }
    }
    const onKeyUp = (e: TargetedKeyboardEvent<HTMLInputElement>) => {
        if (e.key == "Enter") onSend()
        else if (e.key == "ArrowUp") showHistory(historySteps.current + 1)
        else if (e.key == "ArrowDown") showHistory(historySteps.current - 1)
        else if (e.key == "Escape") setSuggestions(undefined)
    }

    return (
        <div
            class={`flex flex-col shrink-0 ${atBottom ? "order-last" : ""} ${
                page ? `p-3 bg-base-200 border-base-300 ${atBottom ? "border-t" : "border-b"}` : "p-2"
            }`}>
            <div class="flex join">
                {/* a phone's keyboard has no arrow keys for the last commands */}
                {[
                    { label: "S164", icon: <PreviousIcon />, step: 1 },
                    { label: "S163", icon: <NextIcon />, step: -1 },
                ].map(({ label, icon, step }) => (
                    <button
                        key={label}
                        type="button"
                        class="btn join-item px-2 hidden mobile:inline-flex mobile:h-11"
                        title={T(label)}
                        aria-label={T(label)}
                        onClick={() => showHistory(historySteps.current + step)}>
                        {icon}
                    </button>
                ))}
                <label class={`input join-item flex-1 mobile:h-11 ${page ? "sm:input-lg" : ""}`}>
                    <span aria-hidden="true" class="font-mono opacity-80">
                        &gt;
                    </span>
                    <input
                        type="text"
                        class="grow min-w-0 font-mono"
                        onInput={(e) => {
                            terminal.input.current = e.currentTarget.value
                            setSuggestions(undefined)
                        }}
                        onKeyDown={onKeyDown}
                        onKeyUp={onKeyUp}
                        ref={inputRef}
                        value={terminal.input.current}
                        placeholder={T("S80")}
                        aria-label={T("S80")}
                        autocomplete="off"
                        autocapitalize="off"
                        spellcheck={false}
                    />
                    {/* what these keys do here: complete a $ command, and the last commands */}
                    {page && <kbd class="kbd kbd-sm max-sm:hidden">Tab</kbd>}
                    {page && <kbd class="kbd kbd-sm max-sm:hidden">↑</kbd>}
                </label>
                <button
                    type="button"
                    class={`btn join-item gap-2 mobile:h-11 ${page ? "btn-primary sm:btn-lg" : ""}`}
                    title={T("S82")}
                    aria-label={T("S81")}
                    onClick={onSend}>
                    <SendIcon size={"1rem" as any} />
                    <span class="mobile:hidden">{T("S81")}</span>
                </button>
            </div>
            {suggestions === null && <div class="mt-2 text-sm text-warning">{T("S253")}</div>}
            {suggestions && (
                <div class="mt-2 max-h-40 overflow-y-auto border border-base-300 rounded-sm">
                    {suggestions.map(({ name, command }) => (
                        <button
                            key={command.names[0]}
                            type="button"
                            class="btn btn-ghost btn-sm w-full justify-start font-normal"
                            onClick={() => {
                                setInput(name)
                                setSuggestions(undefined)
                                inputRef.current?.focus()
                            }}>
                            <strong>{name}</strong>
                            <span class="truncate opacity-60">
                                {[...command.names.filter((other) => other != name), command.description].join(" ")}
                            </span>
                        </button>
                    ))}
                </div>
            )}
        </div>
    )
}

interface TerminalViewProps {
    options: ReturnType<typeof useTerminalOptions>
    // the Terminal page: fills the height, with filter and search
    page?: boolean
    // classes for the row with filter and search
    toolsClass?: string
}

const TerminalView: FunctionalComponent<TerminalViewProps> = ({ options, page = false, toolsClass = "" }) => {
    const { terminal } = useDatasContext()
    const { isVerbose, hideOk, hideStatus, hideText, isAutoScroll, isPaused, pause } = options
    const [search, setSearch] = useState<string>("")
    // the match the search stands on
    const [currentId, setCurrentId] = useState<number | undefined>()
    const output = useRef<HTMLDivElement | null>(null)
    const lastScrollTop = useRef<number>(0)

    const hidePattern = useMemo(() => searchPattern(page ? hideText : ""), [page, hideText])
    const pattern = useMemo(() => searchPattern(search), [search])

    const { lines, hiddenCount } = useMemo(() => {
        const shown = terminal.content.filter(
            (line) =>
                (isVerbose || !line.isverboseOnly) &&
                !(hideOk && line.kind == "ok") &&
                !(hideStatus && line.kind == "status") &&
                !(hidePattern && matches(line.content, hidePattern))
        )
        return {
            lines: shown.slice(-(terminal.maxTerminalMessages.current ?? 400)),
            hiddenCount: terminal.content.length - shown.length,
        }
    }, [terminal.content, terminal.maxTerminalMessages, isVerbose, hideOk, hideStatus, hidePattern])
    const found = useMemo(
        () => (pattern ? lines.filter((line) => matches(line.content, pattern)).map(({ id }) => id) : []),
        [lines, pattern]
    )
    const position = currentId == undefined ? -1 : found.indexOf(currentId)

    // Elements of the lines drawn so far: only new lines are built, unless the search changes
    const drawn = useMemo(() => new WeakMap<ConsoleLine, VNode>(), [pattern, currentId])
    const drawLine = (line: ConsoleLine): VNode => {
        const { id, content } = line
        const pieces = pattern ? splitMatches(content, pattern) : []
        const tag = lineTag.exec(content)
        let text: VNode | string = content
        if (pieces.length > 1)
            text = <Fragment>{pieces.map((piece, i) => (i % 2 ? <mark key={i}>{piece}</mark> : piece))}</Fragment>
        else if (line.type == "stream" && tag?.[2])
            text = (
                <Fragment>
                    {tag[1]}
                    <span class={tagClass[tag[2]] ?? typeClass.warning}>{tag[2]}</span>
                    {content.slice(tag[0].length)}
                </Fragment>
            )
        return (
            <pre
                key={id}
                data-line={id}
                // on the page an answer is indented under its command
                class={`${lineClass} ${wholeLineClass(line)} ${id == currentId ? "bg-base-300" : ""} ${
                    page
                        ? line.type == "echo"
                            ? "font-semibold before:content-['>'] before:inline-block before:w-6 before:opacity-80"
                            : "ps-6"
                        : ""
                }`}>
                {text}
            </pre>
        )
    }

    useEffect(() => {
        const box = output.current
        if (box && isAutoScroll && !terminal.isAutoScrollPaused.current) box.scrollTop = box.scrollHeight
    }, [lines, isAutoScroll, isPaused, terminal.isAutoScrollPaused])

    // Goes to another match, first to the newest one
    const goToMatch = (step: number): void => {
        if (found.length == 0) return
        const next = position < 0 ? found.length - 1 : (position + step + found.length) % found.length
        const id = found[next]
        setCurrentId(id)
        pause(true)
        const box = output.current
        const element = box?.querySelector<HTMLElement>(`[data-line="${id}"]`)
        if (box && element) box.scrollTop = element.offsetTop - box.clientHeight / 2
    }

    return (
        <Fragment>
            <CommandLine atBottom={options.inputAtBottom} page={page} />
            {page && (
                <div class={`flex flex-wrap shrink-0 gap-2 px-3 pb-3 bg-base-200 ${toolsClass}`}>
                    <div class="flex flex-1 items-center gap-1 min-w-52">
                        <label class={`input input-sm flex-1 ${pattern === null ? "input-error" : ""}`}>
                            <SearchIcon class="shrink-0 opacity-60" size={"1rem" as any} />
                            <input
                                type="text"
                                class="grow min-w-0"
                                placeholder={T("S252")}
                                aria-label={T("S252")}
                                value={search}
                                onInput={(e) => {
                                    setSearch(e.currentTarget.value)
                                    setCurrentId(undefined)
                                }}
                                onKeyUp={(e) => {
                                    if (e.key == "Enter") goToMatch(e.shiftKey ? 1 : -1)
                                }}
                            />
                        </label>
                        {pattern && (
                            <span class="text-sm tabular-nums">
                                {position < 0 ? found.length : `${position + 1}/${found.length}`}
                            </span>
                        )}
                        {[
                            { label: "S254", icon: <PreviousIcon />, step: -1 },
                            { label: "S255", icon: <NextIcon />, step: 1 },
                        ].map(({ label, icon, step }) => (
                            <button
                                key={label}
                                type="button"
                                class="btn btn-sm btn-square"
                                title={T(label)}
                                aria-label={T(label)}
                                disabled={found.length == 0}
                                onClick={() => goToMatch(step)}>
                                {icon}
                            </button>
                        ))}
                    </div>
                    <input
                        type="text"
                        class={`input input-sm flex-1 min-w-52 ${hidePattern === null ? "input-error" : ""}`}
                        placeholder={T("S251")}
                        aria-label={T("S251")}
                        value={hideText}
                        onInput={(e) => options.change({ hideText: e.currentTarget.value })}
                    />
                </div>
            )}
            <div
                ref={output}
                class={page ? pageOutputClass : outputClass}
                onScroll={(e: TargetedEvent<HTMLDivElement, UIEvent>) => {
                    const el = e.currentTarget
                    const atEnd = Math.abs(el.scrollTop + el.offsetHeight - el.scrollHeight) < 5
                    if (isPaused ? atEnd : isAutoScroll && !atEnd && el.scrollTop < lastScrollTop.current)
                        pause(!isPaused)
                    lastScrollTop.current = el.scrollTop
                }}>
                {/* otherwise an empty box looks broken: with status reports hidden there is often nothing else */}
                {lines.length == 0 && hiddenCount > 0 && (
                    <div class="m-auto text-center break-normal">
                        <div class="mb-2 opacity-70">
                            {T("S282")} ({hiddenCount})
                        </div>
                        <button type="button" class="btn btn-sm" onClick={() => options.showAll(page)}>
                            {T("S283")}
                        </button>
                    </div>
                )}
                {/* a few lines stand right above the input. Not justify-end: the first ones could not be scrolled to */}
                {page && options.inputAtBottom && lines.length > 0 && <div class="mt-auto" />}
                {lines.map((line) => {
                    const element = drawn.get(line) ?? drawLine(line)
                    drawn.set(line, element)
                    return element
                })}
            </div>
            {lines.length > 0 && hiddenCount > 0 && (
                <div
                    class={`flex shrink-0 items-center gap-2 px-3 py-1 text-sm ${page ? "bg-base-200 border-t border-base-300" : ""}`}>
                    <span class="opacity-80 tabular-nums">
                        {T("S285")} {hiddenCount}
                    </span>
                    <button type="button" class="btn btn-ghost btn-xs" onClick={() => options.showAll(page)}>
                        {T("S283")}
                    </button>
                </div>
            )}
        </Fragment>
    )
}

const TerminalPanel: FunctionalComponent = () => {
    const options = useTerminalOptions()
    const menu = [
        ...options.toggles.map(({ label, checked, toggle }) => ({ label: T(label), checked, onClick: toggle })),
        { label: T("S79"), icon: <DeleteIcon size={"1rem" as any} />, onClick: options.clear },
    ]
    return (
        <PanelCard id="terminalPanel" icon={<TerminalIcon />} title={T("S75")} menu={menu} fillsFullScreen>
            <TerminalView options={options} />
        </PanelCard>
    )
}

const TerminalPanelElement = {
    id: "terminalPanel",
    content: <TerminalPanel />,
    name: "S75",
    icon: <TerminalIcon />,
    show: "showterminalpanel",
    onstart: "openterminalonstart",
    settingid: "terminal",
}

export { TerminalPanel, TerminalPanelElement, TerminalView, useTerminalOptions }

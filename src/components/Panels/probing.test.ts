import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test"
import { isFieldValid, probeMove, waitForProbe } from "./probing"

const createEvents = () => {
    const handlers: Record<string, Set<(data?: unknown) => void>> = {}
    return {
        on: (event: string, fn: (data?: unknown) => void) => void (handlers[event] ??= new Set()).add(fn),
        off: (event: string, fn: (data?: unknown) => void) => void handlers[event]?.delete(fn),
        emit: (event: string, data?: unknown) => [...(handlers[event] ?? [])].forEach((fn) => fn(data)),
    }
}

describe("the zero may only be set after a reported touch", () => {
    beforeEach(() => void vi.useFakeTimers())
    afterEach(() => void vi.useRealTimers())

    const start = () => {
        const events = createEvents()
        const results: boolean[] = []
        const fail = waitForProbe(events, 1000, (isTouched) => results.push(isTouched))
        return { events, results, fail }
    }

    test("a touch counts once, later events change nothing", () => {
        const { events, results } = start()
        events.emit("probe", true)
        events.emit("error", "error:2")
        events.emit("probe", true)
        vi.advanceTimersByTime(5000)
        expect(results).toEqual([true])
    })

    test.each([
        ["error", "error:20"],
        ["alarm", "ALARM:5"],
        ["reset", "Grbl 4.1"],
        ["door", undefined],
        ["probe", false],
        ["probe", undefined],
    ])("%s %s is a failure, also when a touch is reported after it", (event, data) => {
        const { events, results } = start()
        events.emit(event, data)
        events.emit("probe", true)
        expect(results).toEqual([false])
    })

    test("no answer is a failure, and a late touch is ignored", () => {
        const { events, results } = start()
        vi.advanceTimersByTime(1000)
        events.emit("probe", true)
        expect(results).toEqual([false])
    })

    test("a command that could not be sent is a failure", () => {
        const { events, results, fail } = start()
        fail()
        events.emit("probe", true)
        expect(results).toEqual([false])
    })
})

test("probe moves are relative without changing the mode, away from the plate for G38.4 and G38.5", () => {
    expect(["G38.2", "G38.3", "G38.4", "G38.5"].map((type) => probeMove(type, "Z", 15, "20"))).toEqual([
        "G38.6 Z-15 F20",
        "G38.7 Z-15 F20",
        "G38.8 Z15 F20",
        "G38.9 Z15 F20",
    ])
})

test("fields that would make a broken command are invalid", () => {
    const check = (current: string | number | undefined, step?: string) =>
        isFieldValid({ type: "number", min: 1, step, value: { current } })
    expect([undefined, "", "abc", "-5", 0].map((value) => check(value))).toEqual([false, false, false, false, false])
    expect([15, "15", "1.5"].map((value) => check(value))).toEqual([true, true, true])
    expect(["1.234", "19.05", "1.2345"].map((value) => check(value, "0.001"))).toEqual([true, true, true])
    expect(["1.5", "1.55"].map((value) => check(value, "0.5"))).toEqual([true, true])
})

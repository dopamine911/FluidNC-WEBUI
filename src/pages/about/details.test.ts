import { describe, expect, test } from "vite-plus/test"
import { reportText, sortDetails } from "./details"

const details = [
    { id: "FW version", value: "FluidNC v4.1.1 (main-5ab6bc50)" },
    { id: "CPU Cores", value: "2" },
    { id: "Chip ID", value: "33806" },
    { id: "Connected to", value: "MyHomeWiFi" },
    { id: "Current WiFi Mode", value: "STA (E0:5A:1B:00:00:00)" },
    { id: "IP", value: "192.168.1.42" },
    { id: "Something new", value: "secret?" },
]

describe("sortDetails", () => {
    test("the network has a card of its own, what is not known goes to the board", () => {
        const { firmware, board, network } = sortDetails(details)
        expect(firmware).toBe("FluidNC v4.1.1 (main-5ab6bc50)")
        expect(board.map(({ id }) => id)).toEqual(["CPU Cores", "Chip ID", "Something new"])
        expect(network.map(({ id }) => id)).toEqual(["Connected to", "Current WiFi Mode", "IP"])
    })
})

describe("reportText", () => {
    test("says nothing about the network, nor what is not known", () => {
        expect(reportText("3.0.11", "Chrome 143", details)).toBe(
            ["WebUI: 3.0.11", "Firmware: FluidNC v4.1.1 (main-5ab6bc50)", "Browser: Chrome 143", "CPU Cores: 2"].join(
                "\n"
            )
        )
    })
})

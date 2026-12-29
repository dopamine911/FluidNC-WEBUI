/*
 details.ts - sorts what the controller tells about itself ([ESP420]) into the cards of the About page, and writes the
 text for a bug report
*/
interface Detail {
    id: string
    value: string
}

const firmwareId = "FW version"

// All that FluidNC sends about WiFi and Ethernet (WifiConfig.cpp, EthConfig.cpp)
const networkIds = new Set([
    "Current Network Mode",
    "Current WiFi Mode",
    "Disabled Mode",
    "Mixed",
    "Hostname",
    "Connected to",
    "Signal",
    "Phy Mode",
    "Channel",
    "Link",
    "IP Mode",
    "IP",
    "Gateway",
    "Mask",
    "DNS",
    "Web port",
    "Data port",
    "SSID",
    "Visible",
    "Authentication",
    "Max Connections",
    "Connected Clients",
    "Sleep mode",
])

// An id that is not known goes to the board
const sortDetails = (details: Detail[]): { firmware: string; board: Detail[]; network: Detail[] } => ({
    firmware: details.find(({ id }) => id == firmwareId)?.value ?? "",
    board: details.filter(({ id }) => id != firmwareId && !networkIds.has(id)),
    network: details.filter(({ id }) => networkIds.has(id)),
})

// Reports are public: nothing about the network, whose name and addresses say where the machine is. An id that is not
// known is left out too, as it may be about the network, and so is the chip's ID: it is a part of the MAC address
const boardIds = new Set([
    "CPU Cores",
    "CPU Frequency",
    "CPU Temperature",
    "Free memory",
    "SDK",
    "Flash Size",
    "Available Size for update",
    "Available Size for LocalFS",
])
const reportText = (webUi: string, browser: string, details: Detail[]): string =>
    [
        `WebUI: ${webUi}`,
        `Firmware: ${sortDetails(details).firmware}`,
        `Browser: ${browser}`,
        ...details.filter(({ id }) => boardIds.has(id)).map(({ id, value }) => `${id}: ${value}`),
    ].join("\n")

export { reportText, sortDetails }
export type { Detail }

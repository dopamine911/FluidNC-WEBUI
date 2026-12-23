// Fake FluidNC machine for `npm run dev`, run inside the Vite dev server (no second process).
// HTTP: the controller's routes, answered by Hono on the dev server's own port (8088).
// WebSocket: port 8090, because the WebUI opens its WebSocket on the page port + 2.
// Files uploaded to the fake flash and SD card land in server/CNC/FluidNC/Flash and SD.
// `npm run dev:sim` (vite.config.mts, mode "sim") leaves this out and proxies to a real machine instead.
import {
    copyFileSync,
    existsSync,
    mkdirSync,
    readdirSync,
    renameSync,
    rmSync,
    statSync,
    unlinkSync,
    writeFileSync,
} from "node:fs"
import { join, normalize, resolve, sep } from "node:path"
import { styleText } from "node:util"
import { Hono, type Context } from "hono"
import { getMimeType } from "hono/utils/mime"
import { getRequestListener } from "@hono/node-server"
import { serveStatic } from "@hono/node-server/serve-static"
import { WebSocket, WebSocketServer } from "ws"
import type { Plugin } from "vite-plus"
import { commandsQuery, configURI, type SendWS } from "./targets/CNC/FluidNC/index.mts"

const WS_PORT = 8090
const storage = join(import.meta.dirname, "../server/CNC/FluidNC")
const wscolor = (...text: unknown[]) => styleText("cyan", text.join(" "))

type Drive = "Flash" | "SD"
// Sizes the controller reports for its filesystems: 1.31 MB flash, 4 GB SD card.
const driveSize: Record<Drive, number> = { Flash: 1.31 * 1024 * 1024, SD: 4096 * 1024 * 1024 }

function fileSizeString(size: number): string {
    if (size === -1) return ""
    const units = ["B", "KB", "MB", "GB", "TB", "PB", "EB", "ZB", "YB"]
    let i = 0
    while (size >= 1024) {
        size /= 1024
        ++i
    }
    return `${size.toFixed(2)} ${units[i]}`
}

const totalSize = (dir: string): number =>
    readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .reduce((sum, entry) => sum + statSync(join(entry.parentPath, entry.name)).size, 0)

function filesList(mypath: string, drive: Drive): string {
    const currentPath = normalize(join(storage, drive, mypath))
    const totalUsed = totalSize(join(storage, drive))
    const total = driveSize[drive]
    const files = readdirSync(currentPath).map((name) => {
        const st = statSync(join(currentPath, name))
        return { name, size: st.isFile() ? st.size : -1, datetime: st.mtime.toISOString() }
    })
    return JSON.stringify({
        files,
        path: mypath,
        occupation: ((100 * totalUsed) / total).toFixed(0),
        status: "ok",
        total: fileSizeString(total),
        used: fileSizeString(totalUsed),
    })
}

// /files (flash) and /upload (SD): list, delete, deletedir, createdir, rename, and multipart uploads in field
// "myfiles".
const fileRoute = (drive: Drive) => async (c: Context) => {
    const action = c.req.query("action")
    let mypath = c.req.query("path")
    const base = join(storage, drive)
    // Paths stay inside the fake drive: refuse "..", here and for uploaded file names below
    const inside = (p: string) => p === base || p.startsWith(base + sep)
    const filepath = resolve(base, `./${mypath ?? ""}`, c.req.query("filename") ?? "")
    if (!inside(filepath)) return c.text("bad path", 400)
    if (action === "deletedir") {
        console.log(`[server]delete directory ${filepath}`)
        rmSync(filepath, { recursive: true, force: true })
    } else if (action === "delete") {
        console.log(`[server]delete file ${filepath}`)
        unlinkSync(filepath)
    } else if (action === "createdir") {
        mkdirSync(filepath)
        console.log(`[server]new directory ${filepath}`)
    } else if (action === "rename") {
        const newpath = resolve(base, `./${mypath ?? ""}`, c.req.query("newname") ?? "")
        if (!inside(newpath)) return c.text("bad path", 400)
        console.log(`[server]rename ${filepath} to ${newpath}`)
        renameSync(filepath, newpath)
    }
    const body = c.req.method === "POST" ? await c.req.parseBody({ all: true }) : {}
    if (mypath === undefined) {
        const bodyPath = body["path"]
        mypath = typeof bodyPath === "string" ? (bodyPath === "/" ? "" : bodyPath) + "/" : "/"
    }
    if (!inside(resolve(base, `./${mypath}`))) return c.text("bad path", 400)
    const uploads = [body["myfiles"] ?? []].flat().filter((f): f is File => f instanceof File)
    for (const file of uploads) {
        // The WebUI names each file with its full path on the drive ("/sub/x.gcode"); a plain name
        // ("x.gcode") goes into the request's folder. Either way the guard below keeps it inside the drive.
        const fullpath = file.name.startsWith("/")
            ? resolve(base, `.${file.name}`)
            : resolve(base, `./${mypath}`, file.name)
        if (!inside(fullpath)) return c.text("bad path", 400)
        console.log(`[server]upload ${fullpath}`)
        writeFileSync(fullpath, Buffer.from(await file.arrayBuffer()))
    }
    return c.text(filesList(mypath, drive))
}

export const fakeMachine = (): Plugin => ({
    name: "fake-fluidnc-machine",
    apply: "serve",
    configureServer(server) {
        for (const drive of ["Flash", "SD"]) mkdirSync(join(storage, drive), { recursive: true })
        // A file for the config.yaml editor; an edited one is kept
        const config = join(storage, "Flash/config.yaml")
        if (!existsSync(config)) copyFileSync(join(import.meta.dirname, "../server/public/config.yaml"), config)

        let wss: WebSocketServer | undefined
        const sendWS: SendWS = (text, isbinary = true, isNotification = true) => {
            // Binary frames carry the controller's serial output; text frames carry notifications.
            const data = isbinary ? Buffer.from(text, "latin1") : (isNotification ? "NOTIFICATION:" : "") + text
            if (!isbinary) console.log(wscolor("[ws] send:", data))
            for (const client of wss?.clients ?? []) {
                if (client.readyState === WebSocket.OPEN) client.send(data)
            }
        }

        const app = new Hono()
            .get("/config", (c) => configURI(c))
            .get("/command", (c) => commandsQuery(c, sendWS))
            .all("/updatefw", (c) => c.text("ok"))
            .all("/files", fileRoute("Flash"))
            .all("/upload", fileRoute("SD"))
            .use("/sd/*", serveStatic({ root: join(storage, "SD"), rewriteRequestPath: (p) => p.slice(3) }))
            .use("/*", serveStatic({ root: join(storage, "Flash"), precompressed: true }))
            // Like the controller: /page.html is also served from page.html.gz when only that exists
            .use(
                "/*",
                serveStatic({
                    root: join(storage, "Flash"),
                    rewriteRequestPath: (p) => `${p}.gz`,
                    onFound: (_path, c) => {
                        c.header("Content-Encoding", "gzip")
                        c.header("Content-Type", getMimeType(c.req.path) ?? "application/octet-stream")
                    },
                })
            )
        const listener = getRequestListener(app.fetch)

        // Same paths vite.config.mts proxies in sim mode: everything except the page and Vite's own files.
        server.middlewares.use((req, res, next) => {
            if (/^\/(?!$|index\.html|src\/|node_modules\/|@)/.test(req.url ?? "")) void listener(req, res)
            else next()
        })

        // Started on "listening": when Vite restarts after a config edit, the old server
        // closes (and frees port 8090) before the new one listens.
        server.httpServer?.once("listening", () => {
            let currentID = 0
            // Same interfaces as the page: localhost unless `--host` is given
            const host = server.config.server.host
            wss = new WebSocketServer({
                port: WS_PORT,
                host: typeof host === "string" ? host : host ? undefined : "localhost",
            })
            wss.on("error", (error) => {
                console.log(wscolor(`[ws] Error: ${error.message}`))
                if ("code" in error && error.code === "EADDRINUSE")
                    console.log(
                        wscolor(`[ws] Port ${WS_PORT} is taken: is the simulator running? Then use npm run dev:sim`)
                    )
            })
            wss.on("connection", (socket) => {
                console.log(wscolor(`[ws] New connection, currentID:${currentID}`))
                socket.send(`currentID:${currentID}`)
                for (const client of wss?.clients ?? []) {
                    if (client.readyState === WebSocket.OPEN) client.send(`activeID:${currentID}`)
                }
                currentID++
                socket.on("message", (message) => {
                    const text = message.toString()
                    console.log(wscolor("[ws] received:", text))
                    // like FluidNC (WSChannel.cpp): the page takes missing answers for a lost connection
                    if (text.startsWith("PING:")) socket.send("PING:60000:60000")
                    // after a loss the page waits for a report
                    if (text == "?")
                        sendWS("<Idle|MPos:0.000,0.000,0.000,1.000,1.000|FS:0,0|Ov:100,100,100>\n", true, false)
                    if (text.startsWith("$Settings/List")) sendSettingsList(sendWS)
                })
            })
        })
        server.httpServer?.once("close", () => {
            for (const client of wss?.clients ?? []) client.terminate()
            wss?.close()
        })
    },
})

// Answer to "$Settings/List" sent over the WebSocket, one line per frame like the controller.
function sendSettingsList(sendWS: SendWS) {
    const settings = [
        "$Grbl/SoftLimitsEnable=0",
        "$Grbl/HardLimitsEnable=0",
        "$Grbl/HomingCycleEnable=0",
        "$Grbl/HomingDirections=0",
        "$Grbl/MaxSpindleSpeed=0",
        "$Grbl/LaserMode=0",
        "$Grbl/Resolution/X=80.000",
        "$Grbl/Resolution/Y=80.000",
        "$Grbl/Resolution/Z=80.000",
        "$Grbl/MaxRate/X=1000.000",
        "$Grbl/MaxRate/Y=1000.000",
        "$Grbl/MaxRate/Z=1000.000",
        "$Grbl/Acceleration/X=25.000",
        "$Grbl/Acceleration/Y=25.000",
        "$Grbl/Acceleration/Z=25.000",
        "$Grbl/MaxTravel/X=1000.000",
        "$Grbl/MaxTravel/Y=1000.000",
        "$Grbl/MaxTravel/Z=1000.000",
        "$Notification/Type=NONE",
        "$Notification/T1=",
        "$Notification/T2=",
        "$Notification/TS=",
        "$Telnet/Enable=ON",
        "$Telnet/Port=23",
        "$HTTP/BlockDuringMotion=ON",
        "$HTTP/Enable=ON",
        "$HTTP/Port=80",
        "$MDNS/Enable=ON",
        "$WiFi/PsMode=None",
        "$WiFi/Mode=STA>AP",
        "$Sta/Password=********",
        "$Sta/MinSecurity=WPA2-PSK",
        "$WiFi/FastScan=OFF",
        "$Sta/IPMode=DHCP",
        "$Sta/IP=0.0.0.0",
        "$Sta/Gateway=0.0.0.0",
        "$Sta/Netmask=0.0.0.0",
        "$AP/Country=01",
        "$AP/SSID=FluidNCfghj",
        "$AP/Password=********",
        "$AP/IP=192.168.0.1",
        "$AP/Channel=1",
        "$Hostname=fluidnc",
        "$Sta/SSID=BlackWidow",
        "$GCode/Echo=OFF",
        // FluidNC's default (src/SettingsDefinitions.cpp): the controller expands \V \B \X \H
        "$Start/Message=Grbl \\V [FluidNC \\B (\\X) \\H]",
        "$Firmware/Build=",
        "$SD/FallbackCS=-1",
        "$Report/Status=1",
        "$Config/Filename=config.yaml",
        "$Message/Level=Info",
        "ok",
    ]
    for (const line of settings) sendWS(`${line}\n`, true, false)
}

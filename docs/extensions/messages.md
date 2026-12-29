# Messages

An extension and the WebUI talk with `postMessage`. New extensions can use `@fluidnc-webui/extension-kit` for the common
ones, see the [guide](README.md#write-one).

- [How it works](#how-it-works)
- [cmd](#cmd): send a command
- [query](#query): send a web request, or a command only while the machine is idle
- [upload](#upload) and [download](#download): files
- [modal](#modal): dialogs
- [toast](#toast) and [sound](#sound): short notices
- [translate](#translate) and [icon](#icon): the WebUI's texts and icons
- [capabilities](#capabilities): settings of the WebUI, of the controller and of the extension
- [extensionsData](#extensionsdata): save the extension's settings
- [dispatch](#dispatch): talk to other extensions
- [Messages that come by themselves](#messages-that-come-by-themselves)

## How it works

```html
<script>
    const sendMessage = (message) => window.parent.postMessage({ target: "webui", ...message }, "*")

    const processMessage = ({ data, source }) => {
        // only the WebUI: another page that is shown next to this one could send false answers
        if (source != window.parent) return
        if (data.type == "query" && data.id == "mypanel") console.log(data.content)
    }

    // the WebUI knows the page only after it has loaded: send nothing before
    window.addEventListener("load", () => {
        window.addEventListener("message", processMessage)
        sendMessage({ type: "query", id: "mypanel", url: "files", args: { action: "list", path: "/" } })
    })
</script>
```

The WebUI obeys only messages that come from the extension's own frame, while it shows the file from the controller. It
ignores those of a frame inside the extension, of a page from another address, and of a file that was added with another
type than "Extension".

To the WebUI:

| Field | |
|---|---|
| `type` | what to do, one of the types below. Required |
| `target` | always `"webui"`. Required |
| `id` | any name; the answer has the same one. For some types it has a meaning of its own |
| `noDispatch` | `true`: no answer. For `cmd`, `query`, `upload` and `download` |

The answer:

| Field | |
|---|---|
| `type` | the same as in the message |
| `id` | the same as in the message |
| `content.initiator` | the message it answers (for `upload` without the file) |
| `content.status` | `"success"`, `"error"` or `"progress"`, for `cmd`, `query`, `upload` and `download` |
| `content.response` | the result |
| `content.error` | with the status `"error"`: the reason, as text |

- **Answers go to every extension**, not only to the one that asked. Use an `id` of your own and check it.
- **A hidden extension gets no answers**, except to `modal`, `translate` and `icon`. An answer that comes while the user
  is on another page is lost.
- Messages can contain only plain data: no functions or HTML elements.

## cmd

Sends a command to the controller: G-code, `$…` or `[ESP…]`.

```js
sendMessage({ type: "cmd", id: "mypanel", content: "$I" })
```

```js
// answer
{ type: "cmd", id: "mypanel", content: { status: "success", response: "", initiator: { … } } }
{ type: "cmd", id: "mypanel", content: { status: "error", error: "Cannot connect", initiator: { … } } }
```

During a job the command waits and runs afterwards. For commands that move the machine, use `query` with `onlyIdle`.

Single characters that FluidNC handles at once, such as `!` (hold), are sent at once, also while a file is uploaded. When
the user or an extension stops the machine this way, commands that still wait in the page and could start something are
cancelled, settings too: their answer is an error. This also holds for commands sent with `query`, but not for requests
that an extension makes itself, with `fetch`: never send commands that way.

`"success"` means that the controller took the command, not that it is done. With FluidNC `response` is usually empty:
what the machine writes, such as `ok` or the lines of `$$`, comes as [stream](#messages-that-come-by-themselves).

## query

Sends a web request (GET) to the controller.

```js
sendMessage({ type: "query", id: "mypanel", url: "files", args: { action: "list", path: "/" } })
// a command, only while the machine is idle
sendMessage({ type: "query", id: "mypanel", url: "command", args: { cmd: "G0 X10" }, onlyIdle: true })
```

| Field | |
|---|---|
| `url` | without the address: `"files"` for `/files`. Required |
| `args` | the parameters of the address: here `?action=list&path=/` |
| `onlyIdle` | `true`: nothing is sent unless the machine is idle and no job runs. The answer is then the error `"not idle"` |

```js
// answer: response is always text, also if it is JSON
{ type: "query", id: "mypanel", content: { status: "success", response: '{"files":[…],"path":"/"}', initiator: { … } } }
```

## upload

```js
sendMessage({
    type: "upload",
    id: "mypanel",
    url: "files",
    path: "/",
    filename: "file.txt",
    content: arrayBuffer,
    size: arrayBuffer.byteLength,
})
```

| Field | |
|---|---|
| `url` | where to send it: `"files"` for the flash, `"upload"` for the SD card. Required |
| `path` | the folder. Required |
| `filename` | without the folder. Required |
| `content` | the file, as an `ArrayBuffer` or text. Required |
| `size` | in bytes. Required |
| `args` | parameters of the address, as for `query` |

Answers: several with the status `"progress"` and the percentage in `content.progress`, then `"success"` with the new
list of files, or `"error"`.

## download

```js
sendMessage({ type: "download", id: "mypanel", url: "preferences.json" })
```

`url` is the path of the file, `args` as for `query`. Answers as for `upload`; with `"success"`, `content.response` is
the file as a `Blob`: read it with `await content.response.text()`.

## modal

Opens a dialog of the WebUI, over the whole page.

```js
sendMessage({
    type: "modal",
    id: "mypanel",
    content: { id: "mypanel_about", style: "default", title: "About", text: "Some <b>HTML</b>", bt1Txt: "S24", response1: "ok" },
})
```

| Field of `content` | |
|---|---|
| `id` | name of the dialog. While one with this name is open, another one does not open. Required |
| `style` | `"default"`, `"question"`, `"input"` or `"fields"`, see below. Required |
| `title` | Required |
| `icon` | name of an [icon](#icon) |
| `text` | HTML. Not for `"fields"` |
| `bt1Txt`, `bt2Txt` | text of the buttons. Without a text there is no button |
| `response1`, `response2` | what the answer says when the button is pressed |
| `validation` | `"bt1"` or `"bt2"`: the button that confirms, for `"input"` and `"fields"`. Use `"bt1"`: it is on the right, in the main colour |
| `value` | for `"input"`: the text at the start |
| `fields`, `values` | for `"fields"`, see below |
| `hideclose` | `true`: no × to close it |
| `overlay` | `true`: a click next to it closes it |

`title`, `text` and the button texts can be keys of the WebUI's texts, which are then translated: `S24` is Close, `S26`
Please Confirm, `S27` Yes, `S28` Cancel, `S61` Save, `S126` Ok.

```js
// answer, half a second after a button was pressed
{ type: "modal", id: "mypanel", content: { response: "ok", inputData: "", initiator: { … } } }
```

Closing the dialog with × or a click next to it sends no answer.

| Style | |
|---|---|
| `"default"` | a message |
| `"question"` | the same with a question mark |
| `"input"` | one line of text; `inputData` in the answer is what was typed |
| `"fields"` | a form; `inputData` in the answer is an object with the value of each field, by its `id` |

### Fields of a form

```js
sendMessage({
    type: "modal",
    id: "mypanel",
    content: {
        id: "mypanel_settings",
        style: "fields",
        title: "S14",
        fields: [
            {
                id: "area",
                type: "group",
                label: "Area",
                value: [{ id: "xmax", type: "number", label: "X max", append: "mm", min: "0", value: 100 }],
            },
            { id: "active", type: "boolean", label: "Active", value: false },
            {
                id: "speed",
                type: "select",
                label: "Speed",
                value: "slow",
                options: [
                    { value: "slow", label: "Slow" },
                    { value: "fast", label: "Fast" },
                ],
            },
        ],
        // the current values, by id. Without it, those in fields
        values: { xmax: 300, active: true, speed: "fast" },
        validation: "bt1",
        bt1Txt: "S61",
        response1: "save",
        bt2Txt: "S28",
        response2: "cancel",
    },
})
// answer: content.inputData is { xmax: 300, active: true, speed: "fast" }
```

| `type` | `value` |
|---|---|
| `"text"` | text |
| `"number"` | a number |
| `"boolean"` | `true` or `false` |
| `"select"` | the `value` of one of the `options` |
| `"group"` | an array of fields, but no groups |

Every field needs `id`, `type`, `label` and `value`. These are optional:

| Field | |
|---|---|
| `help` | explains the field |
| `append` | the unit, for text and numbers |
| `placeholder` | for text and numbers |
| `min`, `max` | as text (`"0"`). For numbers the limits, for text the length |
| `step` | for numbers, as text (`"0.1"`) |

The confirming button is hidden while a field has a wrong value.

## toast

A short message at the edge of the page. No answer.

```js
sendMessage({ type: "toast", content: { text: "Saved", type: "success" } })
```

`type` is `"success"`, `"error"` or `"default"`.

## sound

No answer.

```js
sendMessage({ type: "sound", content: "beep" })
sendMessage({ type: "sound", content: "error" })
// f: frequency in Hz, d: length in ms
sendMessage({ type: "sound", content: "seq", seq: [{ f: 1046, d: 200 }, { f: 1318, d: 100 }] })
```

## translate

Gives a text of the WebUI in the user's language.

```js
sendMessage({ type: "translate", id: "mypanel", content: "S28" })
// answer: content.response is "Cancel"
sendMessage({ type: "translate", id: "mypanel", all: true })
// answer: content.response is an object with all texts by key, in English
```

The keys are in `src/targets/translations/en.json` and `src/targets/CNC/FluidNC/translations/en.json`. A text that is not
a key comes back unchanged.

## icon

Gives an icon of the WebUI as SVG source. `id` is its name.

```js
sendMessage({ type: "icon", id: "Home" })
// answer: { type: "icon", id: "Home", content: { response: "<svg …>…</svg>", initiator: { … } } }
```

For a name that does not exist, `response` is empty. The names:

Activity, AlertCircle, Anchor, Aperture, Award, BarChart, BellOff, Bell, Bluetooth, Bookmark, Box, Camera, Cast,
CheckCircle, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, ChevronsDown, ChevronsLeft, ChevronsRight, ChevronsUp,
Circle, Clipboard, Clock, Cpu, Crosshair, Database, Delete, Download, Droplet, Edit, EyeOff, Eye, File, Filter, Flag,
Frown, GitCommit, Globe, Grid, HardDrive, Hash, Heart, HelpCircle, Home, Image, Info, Layers, LifeBuoy, List, Loader,
Lock, LogIn, LogOut, Mail, MapPin, Meh, Menu, MessageSquare, MinusCircle, Monitor, Moon, MoreHorizontal, MoreVertical,
Move, PauseCircle, Percent, PlayCircle, PlusCircle, Power, Printer, Radio, RefreshCw, Repeat, RotateCcw, Save,
Scissors, Send, Server, Settings, Share, Slash, Sliders, Smile, Star, StopCircle, Sun, Sunrise, Sunset, Tag, Target,
Terminal, Thermometer, Tool, Trash2, Underline, Upload, VideoOff, Video, VolumeX, Volume, WifiOff, Wifi, Wind,
XCircle, ZapOff, Zap

They are drawn by [Feather](https://feathericons.com).

## capabilities

Gives data the WebUI has loaded. `id` says which:

| `id` | `content.response` |
|---|---|
| `"connection"` | about the controller and the connection: firmware, host name, … |
| `"features"` | settings of the controller |
| `"interface"` | the settings of the Interface tab, each with its type, label and value, and the settings of all extensions |
| `"settings"` | settings of the machine, as the WebUI keeps them |
| `"extensions"` | the saved settings of the extension `name` |

```js
sendMessage({ type: "capabilities", id: "connection" })
sendMessage({ type: "capabilities", id: "extensions", name: "myextension" })
```

Data the WebUI has not loaded yet is empty. An extension without saved settings gets the **text** `"{}"`, not an object.

## extensionsData

Saves the settings of an extension in `preferences.json`. `id` is the name of the extension.

```js
sendMessage({ type: "extensionsData", id: "myextension", content: { xmin: 0, xmax: 300 } })
// answer: content.response is { status: "success" } or { status: "error" }
```

- It replaces all saved settings of the extension: always send all of them.
- `content` comes back from `capabilities` exactly as it was sent: an object as an object, a text as a text.

## dispatch

Sends a message to other extensions. `targetid` is the `id` they get.

```js
sendMessage({ type: "dispatch", id: "sender", targetid: "receiver", content: "any data" })
// all visible extensions get:
{ type: "dispatch", id: "receiver", content: { response: "any data", initiator: { … } } }
```

## Messages that come by themselves

| `type` | `content` |
|---|---|
| `"notification"` | `{ isVisible }`, `{ isConnected }` or both: the extension was shown or hidden; the connection to the controller was lost or is back. Also sent to hidden extensions. The first one comes when the page has loaded |
| `"stream"` | text from the machine: status reports (`<Idle\|…>`), `ok`, `[MSG:…]`, … It comes as it arrives: several lines at once, or a part of one. Collect it and split it at `\n` |
| `"echo"`, `"response"`, `"core"` | other text that the WebUI's terminal gets: commands that were sent, and answers to them |

These have no `initiator`, and the text messages no `id`. Stop timers and drawing while the extension is hidden: the page has only one connection to the
controller.

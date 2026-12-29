# Extensions

An extension is one HTML page that the WebUI shows in a frame, as a panel on the dashboard or as a page of its own. It
talks to the WebUI with messages: send a command, open a dialog, save its settings and so on.

> [!WARNING]
> An extension can send any command to the machine and read all settings. Install only extensions you trust.

Two are in this repository:

| Package | What it does |
|---|---|
| [click2go](../../packages/click2go) | A map of the work area: choose a spot, move there |
| [gcodeViewer](../../packages/gcodeViewer) | A 3D view of G-code for 3D printers |

## Install one

1. Get the file, for example `click2go.html.gz`: from a release, or with `npm run build:extensions`.
2. Upload it to the controller's flash or to the SD card.
3. In Settings, Interface, "Extra content": switch on "Show" and choose "Add content".
4. Set the type to "Extension", and the source to the path of the file: `/click2go.html.gz` in the flash,
   `/sd/click2go.html.gz` on the SD card. Choose "Panel" or "Page".
5. Save.

The file must be on the controller. A page from another address (`http://…`) is shown, but gets no styles,
and the WebUI ignores its messages.

## Try a sample

The [samples](samples) are plain pages, one for each message. They need no build: upload one as it is and add it in the
same way.

## Write one

Copy the folder `packages/click2go`, give it another name in its `package.json` and `vite.config.mts`, and run
`npm install` in the main folder. The files:

| File | What it is |
|---|---|
| `index.html` | the page |
| `src/main.ts` | the code, more files as you like |
| `src/style.css` | styles of its own |
| `vite.config.mts` | the name of the built file |

`npm run build` in its folder writes `dist/<name>.html.gz`: everything in one packed file, because the controller has
little space.

To try it without a controller, start `npm run dev` in the main folder, and run `npm run dev:extensions` there after each
change. It builds all extensions and adds them to the menu of the WebUI. Then reload the page.

`@fluidnc-webui/extension-kit` does what every extension needs, with types:

```ts
import { sendCommandWhenIdle, startExtension } from "@fluidnc-webui/extension-kit"

startExtension({
    // also the key of its settings in preferences.json
    name: "myextension",
    icons: ["Home"],
    onIcons: (icons) => {
        document.querySelector("#home-icon")!.innerHTML = icons.Home ?? ""
    },
    // undefined: none were saved yet
    onSettings: (saved) => {},
    // from the dialog that openSettings() opens
    onSettingsChanged: (values) => {},
    onCommandResult: (result) => {},
})

// refused while the machine is not idle
document.querySelector("#home")!.addEventListener("click", () => sendCommandWhenIdle("myextension", "$H"))
```

For anything the kit does not have, send the [message](messages.md) yourself.

**Commands that move the machine:** send them only from a button the user presses, and only while the machine is idle:
with `sendCommandWhenIdle()`, or `onlyIdle: true` in a `query` message. Any other command waits during a job and runs by
itself afterwards.

## Styles and themes

After the page has loaded, the WebUI adds its own CSS to it, and the class `body-extension` to the body. The CSS is
[Tailwind CSS 4](https://tailwindcss.com) with [daisyUI 5](https://daisyui.com), so an extension looks like the WebUI
without any CSS of its own:

```html
<button class="btn btn-primary m-1">Move</button>
```

**Not every class is there.** The WebUI contains only the classes that its own files, `packages/` and the samples use. If
a class has no effect, it is missing. An extension in `packages/` can bring all it needs itself, with this first line in
its `src/style.css`:

```css
@import "@fluidnc-webui/extension-kit/style.css";
```

Its build then adds the Tailwind and daisyUI classes that its own files use, and the colours still come from the WebUI's
theme. The packed file grows by about 3 kB or more, so leave the line out if the WebUI's classes are enough. A plain
page that is not built has to bring its own CSS.

**Themes work by themselves.** The frame has the same `data-theme` as the WebUI, and it changes at once when the user
changes the theme. Without `data-theme`, the theme follows the computer's light or dark setting. Use the theme's colours
in your own CSS as well:

```css
.my-box {
    color: var(--color-base-content);
    background-color: var(--color-base-200);
    border: 1px solid var(--color-primary);
}
```

Drawings on a canvas do not change by themselves. `onThemeChange()` of the kit says when to draw again:

```ts
import { onThemeChange, themeRgb } from "@fluidnc-webui/extension-kit"

const draw = () => {
    // 2D canvas: the CSS value as it is
    ctx.fillStyle = getComputedStyle(canvas).getPropertyValue("--color-primary")
    // WebGL: numbers from 0 to 1. The second colour is for a page without the WebUI's styles
    gl.clearColor(...themeRgb("--color-base-100", "white"), 1)
}
onThemeChange(draw)
```

## Extensions for the original WebUI

The original ESP3D-WEBUI used spectre.css. Its messages still work here, but these classes and sizes do not:

| Before | Now |
|---|---|
| `d-none` | `hidden`. **Without a change, everything it hid is shown** |
| `form-input`, `form-select` | `input`, `select` |
| `form-switch`, `form-checkbox` | `toggle`, `checkbox` |
| `input-group`, `btn-group` | `join`, with `join-item` on each part |
| `columns`, `column`, `col-*` | `flex` or `grid` |
| `container` | `w-full px-2` |
| `panel`, `hide-low` | no replacement |
| `data-tooltip="text"` | `class="tooltip" data-tip="text"` |
| 1 rem = 20 px | 1 rem = 16 px: sizes in `rem` are 20 % smaller |

To keep an old extension working without going through its code, add at least this to its CSS:

```css
.d-none {
    display: none !important;
}
```

In dialogs, button 1 is on the right in the main colour, and button 2 to its left. If your confirming button is
`bt2Txt`, swap them.

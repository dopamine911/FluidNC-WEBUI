# ESP3D-WEBUI 3.0 ![ESP3D-WEBUI](https://img.shields.io/badge/dynamic/json?label=ESP3D-WEBUI&query=$.version&url=https://raw.githubusercontent.com/luc-github/ESP3D-WEBUI/refs/heads/3.0/info.json)[![Ask DeepWiki](https://deepwiki.com/badge.svg)](https://deepwiki.com/michmela44/ESP3D-WEBUI)

using Preact per @aganov suggestion  
Rewrite per @alxblog suggestion to use proper Preactjs API and lighter css code: use spectre.css instead of bootstrap 4.x

## Beta stage / Ready to test

Only compatible with [ESP3DLib 3.0](https://github.com/luc-github/ESP3DLib/tree/3.0) , [ESP3D 3.0](https://github.com/luc-github/ESP3D/tree/3.0), [grblHAL](https://github.com/grblHAL), [ESP3D_TFT 1.0](https://github.com/luc-github/ESP3D-TFT/tree/main)

[Latest development version ![Development Version](https://img.shields.io/badge/Devt-v3.0-yellow?style=plastic)](https://github.com/luc-github/ESP3D-WEBUI/tree/3.0) ![GitHub last commit (branch)](https://img.shields.io/github/last-commit/luc-github/ESP3D-WEBUI/3.0?style=plastic) [![github-ci](https://github.com/luc-github/ESP3D-WeBUI/workflows/build-ci/badge.svg)](https://github.com/luc-github/ESP3D-WEBUI/actions/workflows/build-ci.yml) [![Project Page ESP3D 3.0](https://img.shields.io/badge/Project%20page-ESP3D%203.0-blue?style=plastic)](https://github.com/users/luc-github/projects/1/views/1)

> [!WARNING]
>
> ### Disclaimer
>
> The software is provided 'as is,' without any warranty of any kind, expressed or implied, including but not limited to the warranties of merchantability, fitness for a particular purpose, and non-infringement. In no event shall the authors or copyright holders be liable for any claim, damages, or other liability, whether in an action of contract, tort, or otherwise, arising from, out of, or in connection with the software or the use or other dealings in the software.
> It is essential that you carefully read and understand this disclaimer before using this software and its components. If you do not agree with any part of this disclaimer, please refrain from using the software.

### Browsers

Tested with Chrome 109 and Firefox 115, the last versions for Windows 7 and 8, and with current Chrome. Older ones are
not tested. To keep it so, the build writes all theme colours in an old notation (`config/plainColors.mts`), and
`src/components/Helpers/popover.ts` opens the menus in browsers that have no popovers.

### Setup development tools

The toolchain is [Vite+](https://viteplus.dev) (`vp`): Vite for dev and build, oxlint, oxfmt and Vitest.
Configuration for all of them is in `vite.config.mts`.

1 - Node.js 22 (see `.nvmrc`)

2 - Install the packages in the repository root

```
npm ci
```

### Start dev server

```
npm run dev
```

Starts the Vite dev server at http://localhost:8088 with a fake FluidNC machine inside it
(`config/fakeMachine.mts`: canned answers, WebSocket on port 8090, the page port + 2). Uploaded files
land in `server/CNC/FluidNC/Flash` and `SD`.

```
npm run dev:sim
```

Same dev server without the fake machine: requests go to port 8080 and the WebSocket to 8090. Forward a
real board or the FluidNC simulator there first (in this project: `firmware/sim/webui-sim.sh dev`).

```
npm run dev:extensions
```

Builds the [extensions](packages), copies them to the fake machine's flash and adds them to the menu of the WebUI. Run
it again after changing one, also while the dev server runs, then reload the page. For another flash, such as the
simulator's, name its folder: `npm run dev:extensions -- ../../sim/native_localfs`.

### Check and test

```
npx vp check        # format check, lint, type check (what CI runs)
npx vp fmt          # format
npx vp lint --fix   # lint with fixes
npx vp test         # tests (watch mode); `npx vp test run` runs once
```

### Build index.html.gz to /dist folder

```
npm run build
```

Type-checks, then writes `dist/index.html.gz` (one gzipped file with all JS and CSS inlined, for the
controller's flash filesystem). `npm run analyze` also writes `bundle-report-CNC-FluidNC.html`, a map of
what takes space in the bundle.

### Build the extensions

```
npm run build:extensions
```

Writes one page per extension: `packages/click2go/dist/click2go.html.gz` and
`packages/gcodeViewer/dist/gcodeViewer.html.gz`. For one of them only, run `npm run build` in its folder. How to
install one, and how to write one, is in [docs/extensions](docs/extensions/README.md).

# Chat

ESP3D is now on discord https://discord.gg/Z4ujTwE

# Need more information ESP3D-WEBUI and ESP3D related projects ?

Go to https://esp3d.io

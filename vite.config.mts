import { gzipSync } from "node:zlib"
import { readFileSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"
import { defineConfig, type Plugin, lazyPlugins } from "vite-plus"
import preact from "@preact/preset-vite"
import tailwindcss from "@tailwindcss/vite"
import { viteSingleFile } from "vite-plugin-singlefile"
import { visualizer } from "rollup-plugin-visualizer"
import { fakeMachine } from "./config/fakeMachine.mts"

// The controller serves one file, dist/index.html.gz, from its small flash
// filesystem, so the build inlines all JS and CSS into index.html and gzips it.
const gzipIndexHtml = (): Plugin => ({
    name: "gzip-index-html",
    apply: "build",
    closeBundle() {
        const html = resolve(import.meta.dirname, "dist/index.html")
        writeFileSync(`${html}.gz`, gzipSync(readFileSync(html), { level: 9 }))
    },
})

export default defineConfig(({ mode }) => ({
    fmt: {
        // From .prettierrc
        printWidth: 120,
        tabWidth: 4,
        useTabs: false,
        semi: false,
        singleQuote: false,
        trailingComma: "es5",
        bracketSpacing: true,
        bracketSameLine: true,
        arrowParens: "always",
        singleAttributePerLine: false,
        proseWrap: "preserve",
        ignorePatterns: [
            "dist/**",
            "server/**",
            "extensions/**",
            "extensions_samples/**",
            "languages/**",
            "tools/**",
            "images/**",
            "Memo/**",
            "package-lock.json",
        ],
    },
    lint: {
        // Ported from .eslintrc.json (eslint:recommended + the listed plugin rules).
        // Only these rules run: the default categories are switched off so the
        // findings match what ESLint reported. Rules ESLint had that oxlint lacks:
        // no-dupe-args and no-octal (syntax errors in modules anyway),
        // no-extra-semi and no-mixed-spaces-and-tabs (the formatter's job),
        // react/no-deprecated (React-only APIs, not used with Preact).
        plugins: ["eslint", "typescript", "react"],
        categories: { correctness: "off" },
        env: { browser: true, node: true, es2021: true },
        jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
        ignorePatterns: ["dist/**", "server/**", "extensions/**", "extensions_samples/**", "tools/**", "Memo/**"],
        rules: {
            "vite-plus/prefer-vite-plus-imports": "error",

            // eslint:recommended (ESLint 8)
            "constructor-super": "error",
            "for-direction": "error",
            "getter-return": "error",
            "no-async-promise-executor": "error",
            "no-case-declarations": "error",
            "no-class-assign": "error",
            "no-compare-neg-zero": "error",
            "no-cond-assign": "error",
            "no-const-assign": "error",
            "no-constant-condition": "error",
            "no-control-regex": "error",
            "no-debugger": "error",
            "no-delete-var": "error",
            "no-dupe-class-members": "error",
            "no-dupe-else-if": "error",
            "no-dupe-keys": "error",
            "no-duplicate-case": "error",
            "no-empty": "error",
            "no-empty-character-class": "error",
            "no-empty-pattern": "error",
            "no-ex-assign": "error",
            "no-extra-boolean-cast": "error",
            "no-func-assign": "error",
            "no-global-assign": "error",
            "no-import-assign": "error",
            "no-inner-declarations": "error",
            "no-invalid-regexp": "error",
            "no-irregular-whitespace": "error",
            "no-loss-of-precision": "error",
            "no-misleading-character-class": "error",
            "no-new-native-nonconstructor": "error",
            "no-nonoctal-decimal-escape": "error",
            "no-obj-calls": "error",
            "no-prototype-builtins": "error",
            "no-redeclare": "error",
            "no-regex-spaces": "error",
            "no-self-assign": "error",
            "no-setter-return": "error",
            "no-shadow-restricted-names": "error",
            "no-sparse-arrays": "error",
            "no-this-before-super": "error",
            "no-undef": "error",
            "no-unexpected-multiline": "error",
            "no-unreachable": "error",
            "no-unsafe-finally": "error",
            "no-unsafe-negation": "error",
            "no-unsafe-optional-chaining": "error",
            "no-unused-labels": "error",
            "no-useless-backreference": "error",
            "no-useless-catch": "error",
            "no-useless-escape": "error",
            "no-with": "error",
            "require-yield": "error",
            "use-isnan": "error",
            "valid-typeof": "error",

            // .eslintrc.json rules
            "no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
            "typescript/no-deprecated": "warn",
            "react/jsx-key": "error",
            "react/no-find-dom-node": "error",
            "react/no-is-mounted": "error",
            "react/rules-of-hooks": "error",
            "react/exhaustive-deps": "warn",
            "prefer-arrow-callback": "warn",
            "prefer-spread": "warn",

            // Icons have names of our own, so that one can be swapped in one place
            "no-restricted-imports": [
                "error",
                {
                    patterns: [
                        {
                            group: ["preact-feather", "preact-feather/*", "@tabler/*"],
                            message: "Import icons from src/components/Icons.ts, and add new ones there.",
                        },
                    ],
                },
            ],
        },
        overrides: [
            {
                files: ["src/components/Icons.ts", "src/components/Images/icons.tsx"],
                rules: { "no-restricted-imports": "off" },
            },
        ],
        options: { typeAware: true, typeCheck: true },
    },
    plugins: lazyPlugins(() => [
        preact(),
        tailwindcss(),
        viteSingleFile(),
        gzipIndexHtml(),
        // `npm run dev`: the fake machine answers the page's requests (config/fakeMachine.mts)
        mode === "development" && fakeMachine(),
        // `npm run analyze` writes a treemap of what is in the bundle
        mode === "analyze" &&
            visualizer({
                filename: "bundle-report-CNC-FluidNC.html",
                gzipSize: true,
                template: "treemap",
            }),
    ]),
    build: {
        outDir: "dist",
        emptyOutDir: true,
        rolldownOptions: {
            output: {
                // Same intent as the old Terser settings: no console calls, no debugger, no comments
                minify: {
                    compress: { dropConsole: true, dropDebugger: true },
                    mangle: true,
                    codegen: { removeWhitespace: true, legalComments: "none" },
                },
            },
        },
    },
    server: {
        port: 8088,
        // `npm run dev:sim`: everything that is not a Vite or source path goes to port 8080:
        // the FluidNC simulator (firmware/sim/webui-sim.sh dev) or a board forwarded there.
        // The WebUI opens its WebSocket on the page port + 2 (8090) by itself, not through this proxy.
        proxy: mode === "sim" ? { "^/(?!$|index\\.html|src/|node_modules/|@)": "http://localhost:8080" } : undefined,
    },
}))

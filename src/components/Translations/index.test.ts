import { expect, test } from "vite-plus/test"
import fluidnc from "../../targets/CNC/FluidNC/translations/en.json"
import cnc from "../../targets/CNC/translations/en.json"
import base from "../../targets/translations/en.json"

// The files are merged into one, and the last one wins: a key used for another text there would replace the first one
test("no key stands for two different texts", () => {
    const seen: Record<string, string> = {}
    const clashes = [fluidnc, cnc, base].flatMap((texts) =>
        Object.entries(texts as Record<string, string>).filter(([key, text]) => (seen[key] ??= text) != text)
    )
    expect(clashes).toEqual([])
})

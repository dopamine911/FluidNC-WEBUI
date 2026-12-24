import { expect, test } from "vite-plus/test"
import { withEdit, withoutEdits } from "./unsavedEdits"

test("an edited field is kept, and forgotten when it has the original value again", () => {
    const original = { hostname: "fluidnc" }
    const edits = withEdit({ apSSID: "shop" }, original, "hostname", "mill")
    expect(edits).toEqual({ apSSID: "shop", hostname: "mill" })
    expect(withEdit(edits, original, "hostname", "fluidnc")).toEqual({ apSSID: "shop" })
    expect(withEdit({}, {}, "apIP", "")).toEqual({})
})

test("saved edits are dropped, but not a field that was changed again while saving", () => {
    const edits = { hostname: "lathe", apSSID: "shop", apIP: "10.0.0.1" }
    expect(withoutEdits(edits, { hostname: "mill", apSSID: "shop" })).toEqual({ hostname: "lathe", apIP: "10.0.0.1" })
})

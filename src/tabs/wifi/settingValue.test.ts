import { expect, test } from "vite-plus/test"
import { decodeSettingValue, encodeSettingValue } from "./settingValue"

test("every character that FluidNC would take for a command is escaped, not only the first", () => {
    expect(encodeSettingValue("a!b!c?d~e%f")).toBe("a%21b%21c%3Fd%7Ee%25f")
    expect(encodeSettingValue("plain Text_1")).toBe("plain Text_1")
})

test("a value comes back as it was", () => {
    for (const value of ["", "~~!!??%%", "100%21", "%7E", "påss wörd"])
        expect(decodeSettingValue(encodeSettingValue(value))).toBe(value)
})

test("a percent sign that is no escape stays", () => {
    expect(decodeSettingValue("50% off")).toBe("50% off")
})

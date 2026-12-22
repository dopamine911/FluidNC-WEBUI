import { describe, expect, it } from "vite-plus/test"
import { BitsArray } from "./arrays"
import { formatFileSizeToString, replaceVariables } from "./strings"

describe("BitsArray", () => {
    it("round-trips an integer through bits, padded to the requested size", () => {
        // bit 0 first: 6 = 0b110
        const bits = BitsArray.fromInt(6, 8)
        expect(bits.bits).toEqual(["0", "1", "1", "0", "0", "0", "0", "0"])
        expect(bits.toInt()).toBe(6)
    })

    it("sets and clears single bits", () => {
        const bits = BitsArray.fromInt(0, 4)
        bits.setBit(3, 1)
        expect(bits.getBit(3)).toBe(1)
        expect(bits.toInt()).toBe(8)
        bits.setBit(3, 0)
        expect(bits.toInt()).toBe(0)
    })

    it("reads bits past the stored ones as 0, like toInt does", () => {
        const bits = BitsArray.fromInt(1, 2)
        expect(bits.getBit(5)).toBe(0)
        expect(bits.toInt()).toBe(1)
    })

    it("reads booleans, 0/1 and '0'/'1' from an array", () => {
        expect(BitsArray.fromArray([true, "0", 1, "", "1"]).toInt()).toBe(0b10101)
    })
})

describe("formatFileSizeToString", () => {
    it("scales to the largest unit below 1024", () => {
        expect(formatFileSizeToString(512)).toBe("512.00 B")
        expect(formatFileSizeToString(108449)).toBe("105.91 KB")
        expect(formatFileSizeToString("3145728")).toBe("3.00 MB")
    })

    it("returns empty text for sizes it cannot read", () => {
        expect(formatFileSizeToString("")).toBe("")
        expect(formatFileSizeToString("abc")).toBe("")
    })
})

describe("replaceVariables", () => {
    const vars = [
        { name: "#selected_x#", value: "12.5" },
        { name: "#secret#", value: "hunter2", notprintable: true },
    ]

    it("replaces every occurrence of each variable", () => {
        expect(replaceVariables(vars, "G0 X#selected_x# ; back to #selected_x#")).toBe("G0 X12.5 ; back to 12.5")
    })

    it("leaves non-printable variables in place when only printable ones are wanted", () => {
        expect(replaceVariables(vars, "pass=#secret#", true)).toBe("pass=#secret#")
        expect(replaceVariables(vars, "pass=#secret#")).toBe("pass=hunter2")
    })

    it("turns values back into variable names when reverted", () => {
        expect(replaceVariables(vars, "G0 X12.5", false, true)).toBe("G0 X#selected_x#")
    })
})

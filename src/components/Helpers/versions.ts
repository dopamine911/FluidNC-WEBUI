/*
 versions.ts - compares versions as FluidNC, the WebUI and their GitHub releases write them
*/

// "FluidNC v4.1.1 (main-5ab6bc50)" and "v4.1.1" are 4.1.1, "v3.7-rc4" is 3.7. Empty without a number
const versionNumber = (text: string): string => /\d+(?:\.\d+)*/.exec(text)?.[0] ?? ""

// Below 0: the first is older; 0: the same; above 0: newer
const compareVersions = (first: string, second: string): number => {
    const [firstParts, secondParts] = [first, second].map((text) => versionNumber(text).split(".").map(Number))
    const count = Math.max(firstParts?.length ?? 0, secondParts?.length ?? 0)
    for (let i = 0; i < count; i++) {
        const difference = (firstParts?.[i] ?? 0) - (secondParts?.[i] ?? 0)
        if (difference != 0) return difference
    }
    return 0
}

export { compareVersions, versionNumber }

/*
 settingValue.ts - how a value travels in "$Name=value" and in FluidNC's list of settings

 FluidNC takes ! ? and ~ out of whatever it receives, because they are commands of their own (hold, status, start).
 Inside a value they are written as %HH, and % itself too (ProcessSettings.cpp, uriDecode and
 uriEncodeGrblCharacters). A password with one of them was saved wrong otherwise, and the machine could not join the
 network any more.
*/

const encodeSettingValue = (value: string): string =>
    value.replace(/[%!?~]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`)

const decodeSettingValue = (value: string): string =>
    value.replace(/%([0-9a-f]{2})/gi, (_all, hex: string) => String.fromCharCode(parseInt(hex, 16)))

export { decodeSettingValue, encodeSettingValue }

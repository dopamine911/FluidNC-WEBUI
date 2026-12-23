/*
 state.ts - daisyUI field state classes (#31)

 The state of a field lives on its group as a class: FormGroup renders has-modification, has-error or
 has-success, and areas/index.tsx toggles the same classes by hand on extension field groups. The
 controls follow that class instead of their own props, so both paths colour them.
*/

// daisyUI input, select, toggle, checkbox and radio all draw their state colour from --input-color
const controlState =
    "in-[.has-modification]:[--input-color:var(--color-warning)] in-[.has-error]:[--input-color:var(--color-error)] in-[.has-success]:[--input-color:var(--color-success)]"

// "form-input-hint" is a hook: areas/index.tsx finds and removes hints by it
const hintClass =
    "form-input-hint block mt-1 text-sm in-[.has-modification]:text-warning in-[.has-error]:text-error in-[.has-success]:text-success"

export { controlState, hintClass }

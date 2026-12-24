/*
 menu.ts - classes for the lines of a menu: the menus of the dashboard cards (PopoverMenu.tsx) and of a file (Files.tsx).
 Plain lists, not daisyUI's `menu` component (about 10 KB of CSS for what these lists need).
*/

const menuItemClass =
    "flex items-center justify-between gap-2 px-3 py-1.5 mobile:py-2.5 rounded-field cursor-pointer hover:bg-base-200"
const menuDividerClass = "my-1 border-t border-base-300"

export { menuItemClass, menuDividerClass }

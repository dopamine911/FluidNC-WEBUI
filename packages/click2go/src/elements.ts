/*
 elements.ts - the elements of index.html
*/
const canvas = document.querySelector("#machine-canvas") as HTMLCanvasElement
const container = document.querySelector("#machine-container") as HTMLDivElement
const moveButton = document.querySelector("#move-button") as HTMLButtonElement
const moveMessage = document.querySelector("#move-message") as HTMLDivElement
const buttonContainer = document.querySelector(".button-container") as HTMLDivElement

export { buttonContainer, canvas, container, moveButton, moveMessage }

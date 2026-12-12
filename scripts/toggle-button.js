/**
 * The mask button that shows whether an NPC's name is hidden and switches it.
 *
 * @introduced v14.0.0
 */
import { getReplacementName, isNameHidden, toggleNameHidden } from "./names.js";

/** Text of the button, e.g. `Players see "Unknown Creature" (click to show the name)`. */
export function getToggleLabel(actor) {
    return isNameHidden(actor)
        ? _loc("NHNN.toggle.hidden", { name: getReplacementName(actor) })
        : _loc("NHNN.toggle.shown");
}

/**
 * @param {() => Actor|null} getActor   Looked up on every click, because documents can be replaced meanwhile
 * @param {string[]} [classes]
 * @returns {HTMLButtonElement|null}
 */
export function createToggleButton(getActor, classes = []) {
    const actor = getActor();
    if (!actor) return null;
    const button = document.createElement("button");
    button.type = "button";
    button.classList.add("nhnn-toggle", ...classes);
    button.dataset.tooltip = ""; // Shows the aria-label
    button.innerHTML = '<i class="fa-solid fa-mask" inert></i>';
    updateToggleButton(button, actor);
    button.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();
        toggleNameHidden(getActor());
    });
    return button;
}

/** Show the actor's current state on an existing button. */
export function updateToggleButton(button, actor) {
    button.classList.toggle("nhnn-shown", !isNameHidden(actor));
    button.ariaLabel = getToggleLabel(actor);
}

/**
 * The mask button that shows whether an NPC's name is hidden and switches it.
 *
 * @introduced v14.0.0
 * @updated v14.1.0 - Also takes the token, whose disposition counts
 */
import { getReplacementName, isNameHidden, toggleNameHidden } from "./names.js";

/** Text of the button, e.g. `Players see "Unknown Creature" (click to show the name)`. */
export function getToggleLabel(actor, token) {
    return isNameHidden(actor, token)
        ? _loc("NHNN.toggle.hidden", { name: getReplacementName(actor, undefined, token) })
        : _loc("NHNN.toggle.shown");
}

/**
 * @param {() => {actor: Actor|null, token?: TokenDocument|null}|null} getCreature   Looked up on every click, because
 *                                                                                   documents can be replaced meanwhile
 * @param {string[]} [classes]
 * @returns {HTMLButtonElement|null}
 */
export function createToggleButton(getCreature, classes = []) {
    const { actor, token } = getCreature() ?? {};
    if (!actor) return null;
    const button = document.createElement("button");
    button.type = "button";
    button.classList.add("nhnn-toggle", ...classes);
    button.dataset.tooltip = ""; // Shows the aria-label
    button.innerHTML = '<i class="fa-solid fa-mask" inert></i>';
    updateToggleButton(button, actor, token);
    button.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();
        const creature = getCreature();
        toggleNameHidden(creature?.actor, creature?.token);
    });
    return button;
}

/** Show the actor's current state on an existing button. */
export function updateToggleButton(button, actor, token) {
    button.classList.toggle("nhnn-shown", !isNameHidden(actor, token));
    button.ariaLabel = getToggleLabel(actor, token);
}

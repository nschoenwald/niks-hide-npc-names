/**
 * Feature: Token HUD
 * Description: Adds a button to the Token HUD of NPCs for the GM.
 *
 * @introduced v14.0.0
 */
import { getSetting } from "../context.js";
import { createToggleButton } from "../toggle-button.js";

export function initTokenHUD() {
    Hooks.on("renderTokenHUD", onRenderTokenHUD);
}

/** Foundry renders the HUD again when the actor changes, which also updates the button. */
function onRenderTokenHUD(app, html) {
    if (!game.user.isGM || !getSetting("showOnTokenHUD") || html.querySelector(".nhnn-toggle")) return;
    const token = app.document;
    if (!token?.actor || token.actor.hasPlayerOwner) return;
    const button = createToggleButton(() => ({ actor: token.actor, token }), ["control-icon"]);
    const config = html.querySelector('[data-action="config"]');
    if (config) config.before(button);
    else html.querySelector(".col.left")?.append(button);
}

/**
 * Feature: Token Nameplates
 * Description: Marks the nameplates of hidden NPCs for the GM, e.g. "Goblin (Hidden)". Players see the replacement name
 * without any help, through the token's `name`.
 *
 * @introduced v14.0.0
 */
import { getSetting } from "../context.js";
import { isNameHidden } from "../names.js";

export function initNameplates() {
    Hooks.on("refreshToken", onRefreshToken);
}

/**
 * This hook runs for every token on every change of vision and every frame of a movement. Foundry only writes the
 * nameplate with the flag `refreshNameplate`, so nothing has to be done without it. Never assign the style here: that
 * draws the text again.
 */
function onRefreshToken(token, flags) {
    if (!flags.refreshNameplate || !game.user.isGM || !isNameHidden(token.actor, token.document)) return;
    const suffix = getSetting("tokenHiddenSuffix")?.trim();
    if (suffix) token.nameplate.text = `${token.document.name} ${suffix}`;
}

/**
 * Write the nameplates on the canvas again, all of them or those of one actor.
 * @param {Actor} [actor]
 */
export function refreshNameplates(actor) {
    const tokens = actor ? actor.getActiveTokens() : (canvas.tokens?.placeables ?? []);
    for (const token of tokens) token.renderFlags.set({ refreshNameplate: true });
}

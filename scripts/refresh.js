/**
 * Shows changed names everywhere, on every client.
 *
 * @introduced v14.0.0
 */
import { MODULE_ID } from "./context.js";
import { getBaseActor } from "./names.js";
import { refreshDirectoryButton } from "./features/actor-directory.js";
import { refreshMessages } from "./features/chat.js";
import { refreshCombatTracker } from "./features/combat-tracker.js";
import { refreshNameplates } from "./features/nameplates.js";

export function initRefresh() {
    Hooks.on("updateActor", (actor, changes) => {
        if (!affectsName(changes)) return;
        const baseActor = getBaseActor(actor);
        refreshNameplates(actor);
        refreshMessages(baseActor.id);
        refreshCombatTracker(baseActor.id);
        refreshDirectoryButton(baseActor);
    });
}

/** Whether an actor update can change who sees which name. */
function affectsName(changes) {
    return (MODULE_ID in (changes.flags ?? {}))
        || ("ownership" in changes)
        || foundry.utils.hasProperty(changes, "prototypeToken.disposition");
}

/** After a changed setting. Several settings saved together only need one refresh. */
export const refreshAll = foundry.utils.debounce(() => {
    if (!game.ready) return;
    refreshNameplates();
    refreshMessages();
    refreshCombatTracker();
    ui.actors?.render();
}, 100);

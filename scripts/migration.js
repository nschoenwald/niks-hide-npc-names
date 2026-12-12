/**
 * Copies the settings and actor flags of the original Hide NPC Names once. The original data is left untouched, and
 * values already set here win. Compendiums aren't changed.
 *
 * @introduced v14.0.0
 */
import { FLAGS, LEGACY_ID, MODULE_ID, MODULE_NAME } from "./context.js";

export async function migrateFromLegacy() {
    if (!game.user.isActiveGM || game.settings.get(MODULE_ID, "legacyMigrated")) return;
    try {
        const settings = await migrateSettings();
        const actors = await migrateActors();
        await game.settings.set(MODULE_ID, "legacyMigrated", true);
        if (settings || actors) ui.notifications.info(_loc("NHNN.notifications.migrated", { settings, actors }));
    } catch (err) {
        console.warn(`${MODULE_NAME} | Copying the data of Hide NPC Names failed. It's tried again on the next start.`, err);
    }
}

async function migrateSettings() {
    const stored = new Map();
    for (const setting of game.settings.storage.get("world")) stored.set(setting.key, setting);

    let count = 0;
    for (const { key, namespace } of [...game.settings.settings.values()]) {
        if (namespace !== MODULE_ID) continue;
        const legacy = stored.get(`${LEGACY_ID}.${key}`);
        if (!legacy || stored.has(`${MODULE_ID}.${key}`)) continue;
        const { type } = game.settings.settings.get(`${MODULE_ID}.${key}`);
        // The original module isn't active, so its setting isn't registered and the stored value isn't converted
        const value = type === Boolean ? String(legacy.value) === "true" : String(legacy.value ?? "");
        await game.settings.set(MODULE_ID, key, value);
        count++;
    }
    return count;
}

/** The flags to copy from an actor, or null if there are none. */
export function getLegacyFlags(flags) {
    const legacy = flags?.[LEGACY_ID];
    if (!legacy) return null;
    const own = flags[MODULE_ID] ?? {};
    const copied = {};
    if ((typeof legacy[FLAGS.HIDDEN] === "boolean") && !(FLAGS.HIDDEN in own)) {
        copied[FLAGS.HIDDEN] = legacy[FLAGS.HIDDEN];
    }
    if (legacy[FLAGS.REPLACEMENT] && !(FLAGS.REPLACEMENT in own)) copied[FLAGS.REPLACEMENT] = legacy[FLAGS.REPLACEMENT];
    return foundry.utils.isEmpty(copied) ? null : copied;
}

async function migrateActors() {
    const updates = [];
    for (const actor of game.actors) {
        const flags = getLegacyFlags(actor.flags);
        if (flags) updates.push({ _id: actor.id, flags: { [MODULE_ID]: flags } });
    }
    if (updates.length) await Actor.implementation.updateDocuments(updates);
    return updates.length;
}

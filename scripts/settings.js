/**
 * World settings. They have the same keys as in the original module, so its values can be copied (`migration.js`).
 *
 * Registered in `i18nInit`, because the default texts are in the language of each user.
 *
 * @introduced v14.0.0
 * @updated v14.1.0 - Empty replacement names by default
 */
import { MODULE_ID } from "./context.js";
import { registerDeletedCreatures } from "./deleted-creatures.js";
import { refreshAll } from "./refresh.js";

const REPLACEMENTS = [
    "hostileNameReplacement", "neutralNameReplacement", "friendlyNameReplacement", "secretNameReplacement"
];

export function registerSettings() {
    const register = (key, data) => game.settings.register(MODULE_ID, key, {
        name: `NHNN.settings.${key}.name`,
        hint: `NHNN.settings.${key}.hint`,
        scope: "world",
        config: true,
        ...data
    });

    // Changes apply right away, for everyone
    const onChange = refreshAll;
    register("hideHostileNames", { type: Boolean, default: true, onChange });
    register("hideNeutralNames", { type: Boolean, default: true, onChange });
    register("hideFriendlyNames", { type: Boolean, default: false, onChange });
    register("hideSecretNames", { type: Boolean, default: true, onChange });

    // Empty means the default text in the language of each user. The settings window stores every value it shows, so a
    // translated default would become the text for everyone.
    for (const key of REPLACEMENTS) register(key, { type: String, default: "", onChange });
    Hooks.on("renderSettingsConfig", (app, html) => {
        for (const key of REPLACEMENTS) {
            const input = html.querySelector(`[name="${MODULE_ID}.${key}"]`);
            if (input) input.placeholder = _loc("NHNN.defaults.replacement");
        }
    });

    register("hideParts", { type: Boolean, default: true, onChange });
    register("ignoredWords", { type: String, default: _loc("NHNN.defaults.ignoredWords"), onChange });

    register("tokenHiddenSuffix", { type: String, default: _loc("NHNN.defaults.suffix"), onChange });
    register("showOnActorDirectory", { type: Boolean, default: true, onChange: () => ui.actors?.render() });
    register("showOnTokenHUD", { type: Boolean, default: true });

    register("legacyMigrated", { type: Boolean, default: false, config: false });
    register("defaultsMigrated", { type: Boolean, default: false, config: false });
    registerDeletedCreatures();
}

/**
 * Up to 14.0.0, saving the settings window stored the default replacement name in the language of that GM. Empty it once,
 * so everyone sees the default in their own language.
 */
export async function migrateDefaults() {
    if (!game.user.isActiveGM || game.settings.get(MODULE_ID, "defaultsMigrated")) return;
    for (const key of REPLACEMENTS) {
        if (game.settings.get(MODULE_ID, key) === _loc("NHNN.defaults.replacement")) {
            await game.settings.set(MODULE_ID, key, "");
        }
    }
    await game.settings.set(MODULE_ID, "defaultsMigrated", true);
}

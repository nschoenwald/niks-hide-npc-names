/**
 * World settings. They have the same keys as in the original module, so its values can be copied (`migration.js`).
 *
 * Registered in `i18nInit`, because the default texts are in the language of each user.
 *
 * @introduced v14.0.0
 */
import { MODULE_ID } from "./context.js";
import { refreshAll } from "./refresh.js";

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

    const replacement = _loc("NHNN.defaults.replacement");
    register("hostileNameReplacement", { type: String, default: replacement, onChange });
    register("neutralNameReplacement", { type: String, default: replacement, onChange });
    register("friendlyNameReplacement", { type: String, default: replacement, onChange });
    register("secretNameReplacement", { type: String, default: replacement, onChange });

    register("hideParts", { type: Boolean, default: true, onChange });
    register("ignoredWords", { type: String, default: _loc("NHNN.defaults.ignoredWords"), onChange });

    register("tokenHiddenSuffix", { type: String, default: _loc("NHNN.defaults.suffix"), onChange });
    register("showOnActorDirectory", { type: Boolean, default: true, onChange: () => ui.actors?.render() });
    register("showOnTokenHUD", { type: Boolean, default: true });

    register("legacyMigrated", { type: Boolean, default: false, config: false });
}

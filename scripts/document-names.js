/**
 * Replaces the `name` property of tokens, prototype tokens and combatants by a getter that returns the name the
 * current user may see. Foundry, systems and modules then show the right name without further changes.
 *
 * The real name is kept in `__name`, like in the original module, because other modules read it there. The stored data
 * (`_source`) always has the real name.
 *
 * @introduced v14.0.0
 * @updated v14.1.0 - Combatants of deleted actors stay hidden
 */
import { findActor, getDisplayName, getTokenDisplayName } from "./names.js";

/**
 * @param {typeof foundry.abstract.DataModel} cls
 * @param {(document: object, name: string) => string} getName     The name to show
 * @param {(document: object, name: string) => *} [toStored]       Converts an assigned name to the value of `__name`
 */
function defineName(cls, getName, toStored = (document, name) => name) {
    // Undefined until it is first assigned: Foundry checks for that while it builds a document
    Object.defineProperty(cls.prototype, "__name", { value: undefined, writable: true, configurable: true });
    Object.defineProperty(cls.prototype, "name", {
        configurable: true,
        get() {
            return getName(this, this.__name);
        },
        set(name) {
            this.__name = toStored(this, name);
        }
    });
}

export function defineDocumentNames() {
    defineName(CONFIG.Token.documentClass, getTokenDisplayName);

    defineName(foundry.data.PrototypeToken, (prototypeToken, name) => getDisplayName(prototypeToken.actor, name));

    /*
     * Foundry gives a combatant without a name of its own the name of its token. For players that can be the
     * replacement, so it isn't stored: null stands for "the token's current name".
     */
    defineName(
        CONFIG.Combatant.documentClass,
        (combatant, name) => {
            if (!name && (name !== null)) return name; // Not prepared yet
            const token = combatant.token;
            if (name === null) return token?.name ?? "";
            if (token) return getTokenDisplayName(token, name);
            return getDisplayName(combatant.actor ?? findActor(combatant.actorId), name);
        },
        (combatant, name) => (name && (name === combatant.token?.name)) ? null : name
    );

    Hooks.on("preCreateToken", keepRealDeltaName);
}

/**
 * Foundry gives the actor of a new unlinked token the token's name if they differ. If a player creates the token, that
 * would store the replacement name.
 */
function keepRealDeltaName(token) {
    const { name, __name: realName } = token;
    if (!realName || (name === realName) || (token._source.delta?.name !== name)) return;
    token.updateSource({ delta: { name: realName === token.baseActor?.name ? null : realName } });
}

/**
 * Transformations of D&D 5e (Polymorph, Wild Shape…), which rename a creature to "Goblin (2) (Dire Wolf)".
 *
 * - An unlinked token keeps its world actor. Its flag `previousTokenData` has the name from before.
 * - A linked actor gets a second world actor for its form, which is deleted when it reverts. `originalActor` points to
 *   the real one.
 *
 * Other systems don't have these flags, so nothing here applies to them.
 *
 * @introduced v14.1.1
 */

/** What Foundry ("Goblin (2)") and Nik's Token Tags ("Goblin [A]") add to a name. It stays visible. */
const NUMBERING = /(?:\s\(\d+\))?(?:\s\[[A-Z]\])?$/;

/** What is left of a transformed name after the original name: numbering, then the forms in brackets. */
const FORMS = /^((?:\s\(\d+\))?(?:\s\[[A-Z]\])?)(\s\((.+)\))$/;

/** Split a name into the name itself and its numbering. */
export function splitNumbering(name) {
    const numbering = name.match(NUMBERING)?.[0] ?? "";
    return [name.slice(0, name.length - numbering.length).trim(), numbering];
}

/** A name without its numbering. */
export const stripNumbering = (name) => splitNumbering(name)[0];

/**
 * Take the name of a transformed creature apart.
 * @param {string} name         E.g. "Goblin (2) (Dire Wolf)"
 * @param {string} original     The name before, without numbering: "Goblin"
 * @returns {{numbering: string, suffix: string, forms: string[]}|null}   " (2)", " (Dire Wolf)" and ["Dire Wolf"]
 */
export function parseTransformedName(name, original) {
    if (!original || !name.startsWith(original)) return null;
    const [base, last] = splitNumbering(name);
    const match = base.slice(original.length).match(FORMS);
    if (!match) return null;
    const [, first, suffix, forms] = match;
    // A tag that was added after the transformation replaces the old one
    const numbering = (last.endsWith("]") ? first.replace(/\s\[[A-Z]\]$/, "") : first) + last;
    return { numbering, suffix, forms: forms.split(") (") };
}

/** The real name of a token from before its transformation, or undefined. Also for what is known of a deleted token. */
export function getPreviousName(token) {
    return token?.flags?.dnd5e?.previousTokenData?.name ?? token?.previousName;
}

/** The id of the world actor this world actor is a form of, or null. */
export function getOriginalId(actor) {
    const flags = actor?.flags?.dnd5e;
    return (flags?.isPolymorphed && !actor.isToken && flags.originalActor) || null;
}

/** Whether the actor only looks different. Its name then ends with "(Appearance)", which isn't the name of a creature. */
export function isLooksOnly(actor) {
    return !!actor?.flags?.dnd5e?.transformOptions?.keep?.includes?.("self");
}

/**
 * The world actors that are the same creature: the original and its forms.
 * @param {Actor} baseActor
 * @returns {Actor[]}   At least the actor itself
 */
export function getSameCreature(baseActor) {
    if ((game.system.id !== "dnd5e") || (game.actors.get(baseActor.id) !== baseActor)) return [baseActor];
    const id = getOriginalId(baseActor) ?? baseActor.id;
    return Array.from(game.actors.values()).filter(actor => (actor.id === id) || (getOriginalId(actor) === id));
}

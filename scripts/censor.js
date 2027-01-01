/**
 * Replaces the names of NPCs in rendered HTML.
 *
 * All names of a text are replaced in one pass. Replacing them one after the other would change the replacement names
 * that are already there, e.g. "Masked Cultist" for a "Cultist Leader" into "Masked Masked Cultist".
 *
 * @introduced v14.0.0
 * @updated v14.1.0 - One pass for all names; HTML in tooltips stays intact; parts of names are matched with their case;
 *                    spell names can be kept
 * @updated v14.1.1 - Names of transformed creatures
 */
import { getSetting } from "./context.js";
import { splitNumbering } from "./forms.js";

/**
 * @typedef {object} HiddenName
 * @property {string[]} names       The real names of one NPC, without numbering
 * @property {string[]} [suffixes]  What a transformation added to them: " (Dire Wolf)"
 * @property {string[]} [forms]     The names of its forms: "Dire Wolf"
 * @property {string} replacement   What is shown instead
 */

/** Attributes that can show a name. Those in HTML_ATTRIBUTES are rendered as HTML. */
const TEXT_ATTRIBUTES = ["data-tooltip-text", "aria-label", "alt", "title"];
const HTML_ATTRIBUTES = ["data-tooltip", "data-tooltip-html"];
const ATTRIBUTE_SELECTOR = [...TEXT_ATTRIBUTES, ...HTML_ATTRIBUTES].map(name => `[${name}]`).join(", ");

const SKIPPED_ELEMENTS = new Set(["SCRIPT", "NOSCRIPT", "STYLE"]);

/** Not inside of a word. */
const WORD_START = "(?<![\\p{L}\\p{N}_])";
/** The end of a word, also followed by a plural or genitive s. */
const WORD_END = "(?=(?:['’]?s)?(?![\\p{L}\\p{N}_]))";

/** Numbering between a name and its form: "Goblin (2) (Dire Wolf)" */
const NUMBERING_PATTERN = "(?:\\s+\\(\\d+\\))?(?:\\s+\\[[A-Z]\\])?";

/** @typedef {(text: string) => string} Replacer */

/** @type {Map<string, Replacer|null>} Compiled replacers by names and settings */
const replacers = new Map();
const MAX_REPLACERS = 200;

const escapeRegExp = (text) => text.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&");

/** Lower case and single spaces, to look up a text that was found. */
const normalize = (text) => text.toLowerCase().trim().replace(/\s+/g, " ");

/** Remove punctuation around a word or phrase. */
const trimPunctuation = (text) => text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");

/** The pattern of a phrase, with any white space between its words. */
const toPattern = (phrase, toWord = escapeRegExp) => phrase.trim().split(/\s+/).map(toWord).join("\\s+");

/** The pattern of a word in upper or lower case. The flag "i" would also apply to the parts of names. */
function anyCase(word) {
    return Array.from(word, char => {
        const variants = new Set([char, char.toLowerCase(), char.toUpperCase()]);
        return variants.size > 1 ? `(?:${[...variants].map(escapeRegExp).join("|")})` : escapeRegExp(char);
    }).join("");
}

/**
 * The parts of a name that "Hide Parts" hides: every word and group of neighbouring words except those that only
 * consist of ignored words, numbers or single letters.
 * @param {string} name
 * @param {Set<string>} ignored     Ignored words in lower case
 * @returns {string[]}
 */
export function getParts(name, ignored) {
    const words = name.trim().split(/\s+/);
    if (words.length < 2) return [];

    const meaningful = words.map((word, index) => {
        word = trimPunctuation(word);
        if ((word.length < 2) || !/\p{L}/u.test(word) || ignored.has(word.toLowerCase())) return false;
        // Small words in the middle of a name, in any language: "Strahd von Zarovich", "Ritter des Todes"
        return (index === words.length - 1) || !/^\p{Ll}{1,3}$/u.test(word);
    });

    const parts = [];
    for (let start = 0; start < words.length; start++) {
        for (let end = start + 1; end <= words.length; end++) {
            if ((end - start === words.length) || !meaningful.slice(start, end).some(Boolean)) continue;
            parts.push(trimPunctuation(words.slice(start, end).join(" ")));
        }
    }
    return parts;
}

/**
 * How a part of a name can be written. A lower-case word in a text usually isn't the name: "8 fire damage" by a Fire
 * Elemental.
 */
function getSpellings(part) {
    return [part, part[0].toUpperCase() + part.slice(1), part.toUpperCase()];
}

/** @returns {Replacer|null} */
function createReplacer(hiddenNames, keep, hideParts, ignoredWords) {
    /** @type {Map<string, string>} What is shown for each phrase */
    const results = new Map();
    /** @type {Map<string, string>} Patterns with the text they are for */
    const patterns = new Map();

    // In the order of precedence. The full name of any NPC wins over everything else.
    for (const { names, replacement } of hiddenNames) {
        for (const name of names) {
            const key = normalize(name);
            if (!key || results.has(key)) continue;
            results.set(key, replacement);
            patterns.set(toPattern(name, anyCase), key);
        }
    }
    if (!results.size) return null;

    // Names with a form, as a whole. The numbering between them stays.
    const allSuffixes = new Set();
    for (const { names, suffixes = [] } of hiddenNames) {
        for (const suffix of suffixes) {
            allSuffixes.add(` ${normalize(suffix)}`);
            for (const name of names) {
                const pattern = `${toPattern(name, anyCase)}${NUMBERING_PATTERN}\\s+${toPattern(suffix, anyCase)}`;
                patterns.set(pattern, normalize(name + suffix));
            }
        }
    }
    const replaceWithForm = (match) => {
        const text = match.replace(/\s+/g, " ");
        for (const suffix of allSuffixes) {
            if (!text.toLowerCase().endsWith(suffix)) continue;
            const [name, numbering] = splitNumbering(text.slice(0, -suffix.length));
            const replacement = results.get(normalize(name));
            if (replacement) return replacement + numbering;
        }
        return undefined;
    };

    // Replacement names and names of spells stay as they are
    for (const { replacement } of hiddenNames) {
        const key = normalize(replacement);
        if (!key || results.has(key)) continue;
        results.set(key, null);
        patterns.set(toPattern(replacement), key);
    }
    for (const text of keep) {
        const key = normalize(text);
        if (!key || results.has(key)) continue;
        results.set(key, null);
        patterns.set(toPattern(text), key);
    }

    // A form is hidden like a part of the name, also without "Hide Parts"
    const addPart = (part, replacement) => {
        const key = normalize(part);
        if (!key || results.has(key)) return;
        results.set(key, replacement);
        for (const spelling of getSpellings(part)) patterns.set(toPattern(spelling), key);
    };
    for (const { forms = [], replacement } of hiddenNames) {
        for (const form of forms) addPart(form.trim(), replacement);
    }

    if (hideParts) {
        const ignored = new Set(ignoredWords.toLowerCase().split(/[\s,;]+/).filter(Boolean));
        for (const { names, forms = [], replacement } of hiddenNames) {
            for (const part of [...names, ...forms].flatMap(name => getParts(name, ignored))) addPart(part, replacement);
        }
    }

    // The longest text first
    const alternatives = [...patterns].sort(([, a], [, b]) => b.length - a.length).map(([pattern]) => pattern);
    const regExp = new RegExp(`${WORD_START}(?:${alternatives.join("|")})${WORD_END}`, "gu");
    return (text) => text.replace(regExp, match => {
        const key = normalize(match);
        const result = results.has(key) ? results.get(key) : replaceWithForm(match);
        // Unknown only if upper and lower case don't match one to one: better hide too much than too little
        return result === null ? match : (result ?? hiddenNames[0].replacement);
    });
}

/**
 * @param {HiddenName[]} hiddenNames
 * @param {string[]} keep       Texts that stay although they contain a name
 * @returns {Replacer|null}
 */
export function getReplacer(hiddenNames, keep = []) {
    const hideParts = !!getSetting("hideParts");
    const ignoredWords = getSetting("ignoredWords") ?? "";
    const key = JSON.stringify([hideParts, ignoredWords, keep, hiddenNames.map(h => [h.names, h.suffixes, h.forms, h.replacement])]);
    if (replacers.has(key)) return replacers.get(key);

    const replacer = createReplacer(hiddenNames, keep, hideParts, ignoredWords);
    if (replacers.size >= MAX_REPLACERS) replacers.clear();
    replacers.set(key, replacer);
    return replacer;
}

/**
 * Replace names in the text and the tooltips of an element. Only changed nodes are written.
 * @param {HTMLElement} root
 * @param {HiddenName[]} hiddenNames
 * @param {string[]} [keep]     Texts that stay although they contain a name, e.g. the spell "Mage Armor" of a Mage
 */
export function replaceNames(root, hiddenNames, keep) {
    const replacer = getReplacer(hiddenNames, keep);
    if (replacer) replaceInNode(root, replacer);
}

/**
 * @param {HTMLElement|DocumentFragment} root
 * @param {Replacer} replacer
 * @returns {boolean}   Whether anything changed
 */
function replaceInNode(root, replacer) {
    let changed = false;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
        const node = walker.currentNode;
        if (SKIPPED_ELEMENTS.has(node.parentElement?.tagName)) continue;
        const text = replacer(node.data);
        if (text === node.data) continue;
        node.data = text;
        changed = true;
    }

    const elements = [...root.querySelectorAll(ATTRIBUTE_SELECTOR)];
    if (root.matches?.(ATTRIBUTE_SELECTOR)) elements.unshift(root);
    for (const element of elements) {
        for (const [attributes, replace] of [[TEXT_ATTRIBUTES, replacer], [HTML_ATTRIBUTES, replaceInHTML]]) {
            for (const attribute of attributes) {
                const old = element.getAttribute(attribute);
                if (!old) continue;
                const text = replace(old, replacer);
                if (text === old) continue;
                element.setAttribute(attribute, text);
                changed = true;
            }
        }
    }
    return changed;
}

/** Replace names in the text of an HTML string, not in its tags. */
function replaceInHTML(html, replacer) {
    // Most tooltips are plain text or a translation key
    if (!/[<&]/.test(html) && (replacer(html) === html)) return html;
    const template = document.createElement("template");
    template.innerHTML = html;
    return replaceInNode(template.content, replacer) ? template.innerHTML : html;
}

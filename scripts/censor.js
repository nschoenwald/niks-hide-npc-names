/**
 * Replaces an NPC's names in rendered HTML.
 *
 * @introduced v14.0.0
 */
import { getSetting } from "./context.js";

/** Attributes that can show a name. Those in HTML_ATTRIBUTES are rendered as HTML. */
const TEXT_ATTRIBUTES = ["data-tooltip-text", "aria-label", "alt", "title"];
const HTML_ATTRIBUTES = ["data-tooltip", "data-tooltip-html"];
const ATTRIBUTE_SELECTOR = [...TEXT_ATTRIBUTES, ...HTML_ATTRIBUTES].map(name => `[${name}]`).join(", ");

const SKIPPED_ELEMENTS = new Set(["SCRIPT", "NOSCRIPT", "STYLE"]);

/** @type {Map<string, RegExp|null>} Compiled patterns by names and settings */
const patterns = new Map();
const MAX_PATTERNS = 200;

const escapeRegExp = (text) => text.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&");

/** Remove punctuation around a word or phrase. */
const trimPunctuation = (text) => text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");

/**
 * The phrases to replace for one name: the full name and, with "Hide Parts", every word and group of neighbouring words
 * except those that only consist of ignored words, numbers or single letters.
 * @param {string} name
 * @param {boolean} hideParts
 * @param {Set<string>} ignored     Ignored words in lower case
 * @returns {string[]}
 */
export function getPhrases(name, hideParts, ignored) {
    const words = name.trim().split(/\s+/);
    const phrases = [words.join(" ")];
    if (!hideParts || (words.length < 2)) return phrases;

    const meaningful = words.map((word, index) => {
        word = trimPunctuation(word);
        if ((word.length < 2) || !/\p{L}/u.test(word) || ignored.has(word.toLowerCase())) return false;
        // Small words in the middle of a name, in any language: "Strahd von Zarovich", "Ritter des Todes"
        return (index === words.length - 1) || !/^\p{Ll}{1,3}$/u.test(word);
    });

    for (let start = 0; start < words.length; start++) {
        for (let end = start + 1; end <= words.length; end++) {
            if (!meaningful.slice(start, end).some(Boolean)) continue;
            phrases.push(trimPunctuation(words.slice(start, end).join(" ")));
        }
    }
    return phrases;
}

/**
 * A pattern that finds the names as whole words, also followed by a plural or genitive s.
 * @param {string[]} names
 * @returns {RegExp|null}
 */
export function getPattern(names) {
    const hideParts = !!getSetting("hideParts");
    const ignoredWords = getSetting("ignoredWords") ?? "";
    const key = [hideParts, ignoredWords, ...names].join("\n");
    if (patterns.has(key)) return patterns.get(key);

    const ignored = new Set(ignoredWords.toLowerCase().split(/[\s,;]+/).filter(Boolean));
    const phrases = new Set(names.flatMap(name => getPhrases(name, hideParts, ignored)).filter(Boolean));
    const alternatives = [...phrases]
        .sort((a, b) => b.length - a.length)
        .map(phrase => phrase.split(" ").map(escapeRegExp).join("\\s+"));
    const pattern = alternatives.length
        ? new RegExp(`(?<![\\p{L}\\p{N}_])(?:${alternatives.join("|")})(?=(?:['’]?s)?(?![\\p{L}\\p{N}_]))`, "giu")
        : null;

    if (patterns.size >= MAX_PATTERNS) patterns.clear();
    patterns.set(key, pattern);
    return pattern;
}

/**
 * Replace names in the text and the tooltips of an element. Only changed nodes are written.
 * @param {HTMLElement} root
 * @param {string[]} names
 * @param {string} replacement
 */
export function replaceNames(root, names, replacement) {
    const pattern = getPattern(names);
    if (!pattern) return;

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
        const node = walker.currentNode;
        if (SKIPPED_ELEMENTS.has(node.parentElement?.tagName)) continue;
        // A function, so that "$" in the replacement has no special meaning
        const text = node.data.replace(pattern, () => replacement);
        if (text !== node.data) node.data = text;
    }

    const replaceAttributes = (element, attributes, value) => {
        for (const attribute of attributes) {
            const old = element.getAttribute(attribute);
            if (!old) continue;
            const text = old.replace(pattern, () => value);
            if (text !== old) element.setAttribute(attribute, text);
        }
    };
    const escaped = foundry.utils.escapeHTML(replacement);
    const elements = [...root.querySelectorAll(ATTRIBUTE_SELECTOR)];
    if (root.matches?.(ATTRIBUTE_SELECTOR)) elements.unshift(root);
    for (const element of elements) {
        replaceAttributes(element, TEXT_ATTRIBUTES, replacement);
        replaceAttributes(element, HTML_ATTRIBUTES, escaped);
    }
}

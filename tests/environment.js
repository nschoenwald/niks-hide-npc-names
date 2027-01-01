/**
 * The parts of Foundry the module uses, small enough to test names and HTML without a world. Import it before any
 * script of the module.
 */
import { createRequire } from "node:module";
import process from "node:process";

// Not with `await import()`: the scripts of the module would run before it is done
const { JSDOM } = createRequire(import.meta.url)(process.env.JSDOM_PATH);
const dom = new JSDOM("<!DOCTYPE html><body></body>");
for (const key of ["document", "NodeFilter", "HTMLElement"]) globalThis[key] = dom.window[key];
globalThis.window = dom.window;

export const MODULE_ID = "niks-hide-npc-names";

const hooks = new Map();
globalThis.Hooks = {
    on: (name, fn) => hooks.set(name, [...(hooks.get(name) ?? []), fn]),
    once: (name, fn) => Hooks.on(name, fn),
    callAll: (name, ...args) => {
        for (const fn of hooks.get(name) ?? []) fn(...args);
    }
};

const TEXTS = { "NHNN.defaults.replacement": "Unknown Creature", "NHNN.defaults.ignoredWords": "a, of, the" };
globalThis._loc = (key) => TEXTS[key] ?? key;
globalThis._del = Symbol("delete");

const actors = new Map();
const scenes = new Map();

globalThis.Actor = class Actor {
    constructor({ id, name, type = "npc", disposition = -1, flags = {}, playerOwned = false, items = [], token = null }) {
        Object.assign(this, { id, type, items, token, isToken: !!token, hasPlayerOwner: playerOwned, name });
        this.flags = { [MODULE_ID]: flags };
        this.prototypeToken = { name, disposition };
    }

    /** Only for flags of the module */
    async update({ [`flags.${MODULE_ID}`]: flags }) {
        for (const [key, value] of Object.entries(flags)) {
            if (value === _del) delete this.flags[MODULE_ID][key];
            else this.flags[MODULE_ID][key] = value;
        }
    }
};

class TokenDocument {
    constructor(data) {
        Object.assign(this, data);
        this.name = data.name;
    }
    get baseActor() {
        return actors.get(this.actorId) ?? null;
    }
    get actor() {
        return this.baseActor;
    }
}
globalThis.TokenDocument = TokenDocument;
globalThis.ChatMessage = class {
    static getSpeakerActor({ scene, token, actor }) {
        return scenes.get(scene)?.tokens.get(token)?.actor ?? actors.get(actor) ?? null;
    }
};
class ImagePopout {}

globalThis.fromUuidSync = (uuid) => {
    const parts = uuid.split(".");
    if (parts[0] === "Actor") return actors.get(parts[1]) ?? null;
    const token = scenes.get(parts[1])?.tokens.get(parts[3]) ?? null;
    return parts[4] ? (token?.actor ?? null) : token;
};

const values = new Map();
const settings = new Map();
globalThis.game = {
    ready: true,
    system: { id: "test" },
    user: { isGM: false },
    users: { activeGM: { isSelf: true } },
    messages: { size: 1, [Symbol.iterator]: () => [][Symbol.iterator]() },
    actors, scenes,
    settings: {
        settings,
        register: (namespace, key, data) => settings.set(`${namespace}.${key}`, { ...data, namespace, key }),
        get: (namespace, key) => {
            const id = `${namespace}.${key}`;
            if (!settings.has(id)) throw new Error(`${id} is not registered`);
            return values.has(id) ? values.get(id) : settings.get(id).default;
        },
        set: async (namespace, key, value) => {
            const id = `${namespace}.${key}`;
            values.set(id, value);
            settings.get(id).onChange?.(value);
            Hooks.callAll("updateSetting", { key: id });
        }
    }
};
globalThis.canvas = { tokens: { placeables: [] } };
globalThis.ui = {};
globalThis.CONFIG = { Token: { documentClass: TokenDocument }, Combatant: { documentClass: class {} } };
globalThis.foundry = {
    applications: { instances: new Map(), apps: { ImagePopout } },
    data: { PrototypeToken: class {} },
    utils: {
        debounce: (fn) => fn,
        hasProperty: (object, path) => path.split(".").reduce((value, key) => value?.[key], object) !== undefined
    }
};

export const setSetting = (key, value) => game.settings.set(MODULE_ID, key, value);

export function addActor(data) {
    const actor = new Actor(data);
    actors.set(actor.id, actor);
    return actor;
}

export function addToken(data) {
    const token = new TokenDocument(data);
    if (!scenes.has("s")) scenes.set("s", { tokens: new Map() });
    scenes.get("s").tokens.set(token.id, token);
    return token;
}

export function deleteActor(actor) {
    actors.delete(actor.id);
    Hooks.callAll("deleteActor", actor);
}

export function deleteToken(token) {
    scenes.get("s").tokens.delete(token.id);
    Hooks.callAll("deleteToken", token);
}

/** Render a chat message as the current user sees it. */
export function renderChat(html, speaker = {}, message = {}) {
    const element = document.createElement("div");
    element.innerHTML = html;
    Hooks.callAll("renderChatMessageHTML", { speaker, flags: {}, ...message }, element);
    return element;
}

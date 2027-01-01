/**
 * The window with the settings of one actor: whether its name is hidden, and its replacement name.
 *
 * Only real choices are stored. "Default" and an empty name keep following the module settings.
 *
 * @introduced v14.0.0
 * @updated v14.1.0 - Shows the default for the disposition of the token
 * @updated v14.1.1 - Choices for a transformed creature stay when it reverts
 */
import { FLAGS, MODULE_ID } from "./context.js";
import { getBaseActor, getDefaultReplacement, getDisposition, isHiddenByDefault, updateOverrides } from "./names.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

export class HideNameConfig extends HandlebarsApplicationMixin(ApplicationV2) {
    /** @override */
    static DEFAULT_OPTIONS = {
        id: "nhnn-config-{id}",
        tag: "form",
        classes: ["nhnn-config", "standard-form"],
        window: { title: "NHNN.config.title", icon: "fa-solid fa-mask", contentClasses: ["standard-form"] },
        position: { width: 480, height: "auto" },
        form: { handler: HideNameConfig.#onSubmit, closeOnSubmit: true },
        actions: { clear: HideNameConfig.#onClear }
    };

    /** @override */
    static PARTS = {
        form: { template: `modules/${MODULE_ID}/templates/hide-name-config.hbs` },
        footer: { template: "templates/generic/form-footer.hbs" }
    };

    /** @param {{actor: Actor}} options */
    constructor({ actor, ...options }) {
        super(options);
        this.#actor = getBaseActor(actor);
        this.#token = actor.token;
    }

    /** @type {Actor} */
    #actor;

    /** @type {TokenDocument|null} The token whose sheet the window was opened from, if it has its own actor */
    #token;

    /** @override */
    get title() {
        return `${_loc(this.options.window.title)}: ${this.#actor.name}`;
    }

    /** @override */
    async _prepareContext() {
        const flags = this.#actor.flags[MODULE_ID] ?? {};
        const hidden = flags[FLAGS.HIDDEN];
        const state = _loc(isHiddenByDefault(this.#actor, this.#token) ? "NHNN.config.hidden" : "NHNN.config.revealed");
        const disposition = getDisposition(this.#actor, this.#token);
        const dispositionKey = Object.entries(CONST.TOKEN_DISPOSITIONS).find(([, value]) => value === disposition)?.[0];
        return {
            rootId: this.id,
            disposition: dispositionKey ? _loc(`TOKEN.DISPOSITION.${dispositionKey}`) : "",
            hidden: typeof hidden === "boolean" ? String(hidden) : "",
            choices: {
                "": _loc("NHNN.config.default", { state }),
                true: _loc("NHNN.config.hidden"),
                false: _loc("NHNN.config.revealed")
            },
            replacement: flags[FLAGS.REPLACEMENT] ?? "",
            defaultReplacement: getDefaultReplacement(this.#actor, this.#token),
            buttons: [
                { type: "submit", icon: "fa-solid fa-floppy-disk", label: "NHNN.config.save" },
                { type: "button", action: "clear", icon: "fa-solid fa-arrow-rotate-left", label: "NHNN.config.clear" }
            ]
        };
    }

    /** Store both values, or remove those that follow the module settings. */
    async #save(hidden, replacement) {
        await updateOverrides(this.#actor, {
            [FLAGS.HIDDEN]: hidden ?? _del,
            [FLAGS.REPLACEMENT]: replacement || _del
        });
    }

    /** @this {HideNameConfig} */
    static async #onSubmit(event, form, formData) {
        const { hidden, replacement } = formData.object;
        await this.#save({ true: true, false: false }[hidden], replacement?.trim());
    }

    /** @this {HideNameConfig} */
    static async #onClear() {
        await this.#save();
        await this.close();
    }
}

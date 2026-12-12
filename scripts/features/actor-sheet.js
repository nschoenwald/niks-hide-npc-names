/**
 * Feature: Actor Sheet
 * Description: Adds an entry to the window header of NPC sheets for the GM. It opens the settings of the actor.
 *
 * @introduced v14.0.0
 */
import { HideNameConfig } from "../hide-name-config.js";

export function initActorSheet() {
    Hooks.on("getHeaderControlsActorSheetV2", (app, controls) => {
        const actor = app.actor;
        if (!isConfigurable(actor)) return;
        controls.push({
            action: "nhnnConfigure",
            icon: "fa-solid fa-mask",
            label: "NHNN.config.title",
            onClick: () => openConfig(actor)
        });
    });

    // Systems which still use the old application framework
    Hooks.on("getActorSheetHeaderButtons", (app, buttons) => {
        const actor = app.actor;
        if (!isConfigurable(actor)) return;
        buttons.unshift({
            class: "nhnn-configure",
            icon: "fa-solid fa-mask",
            label: "NHNN.config.title",
            onclick: () => openConfig(actor)
        });
    });
}

const isConfigurable = (actor) => game.user.isGM && !!actor && !actor.hasPlayerOwner;

const openConfig = (actor) => new HideNameConfig({ actor }).render({ force: true });

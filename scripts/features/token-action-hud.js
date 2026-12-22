/**
 * Feature: Token Action HUD
 * Description: Adds an action to Token Action HUD Core that hides or shows the name of the selected NPC, for the GM.
 *
 * @introduced v14.0.0
 */
import { MODULE_ID, MODULE_NAME } from "../context.js";
import { getReplacementName, isNameHidden, toggleNameHidden } from "../names.js";

export function initTokenActionHUD() {
    let ActionHandler;
    let RollHandler;

    Hooks.on("tokenActionHudCoreRegisterDefaults", (defaults) => {
        defaults.groups.push({ id: MODULE_ID, name: MODULE_NAME, listName: `Group: ${MODULE_NAME}`, type: "system" });
    });

    Hooks.on("tokenActionHudCoreApiReady", (module) => {
        ActionHandler = class extends module.api.ActionHandlerExtender {
            constructor(actionHandler) {
                super(actionHandler);
                this.actionHandler = actionHandler;
            }

            /** @override */
            extendActionHandler() {
                // There is no actor if several tokens are selected
                const { actor } = this.actionHandler;
                const token = this.actionHandler.token?.document;
                if (!game.user.isGM || !actor || actor.hasPlayerOwner) return;
                const name = isNameHidden(actor, token)
                    ? _loc("NHNN.tokenActionHUD.hidden", { name: getReplacementName(actor, undefined, token) })
                    : _loc("NHNN.tokenActionHUD.shown");
                this.actionHandler.addActions([{
                    id: "toggleNameHidden",
                    name,
                    img: `modules/${MODULE_ID}/assets/mask-solid.svg`,
                    encodedValue: MODULE_ID
                }], { id: MODULE_ID, type: "system" });
            }
        };

        RollHandler = class extends module.api.RollHandlerExtender {
            /** @override */
            handleActionClick(event, encodedValue, actionHandler) {
                if (encodedValue !== MODULE_ID) return false;
                toggleNameHidden(actionHandler.actor, actionHandler.token?.document);
                return true;
            }
        };
    });

    Hooks.on("tokenActionHudCoreAddActionHandlerExtenders", (actionHandler) => {
        if (ActionHandler) actionHandler.addActionHandlerExtender(new ActionHandler(actionHandler));
    });

    Hooks.on("tokenActionHudCoreAddRollHandlerExtenders", (rollHandler) => {
        if (RollHandler) rollHandler.addRollHandlerExtender(new RollHandler());
    });
}

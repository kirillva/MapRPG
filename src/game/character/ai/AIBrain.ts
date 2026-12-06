/**
 * Базовый класс ИИ-логики: решает действия (Brain.decide), не выполняет их.
 * Наследники: WanderBrain и будущие chase/flee/patrol.
 */
import type { Brain, BrainContext } from "../../turns/brain";
import type { Action } from "../../turns/action";

export abstract class AIBrain implements Brain {
  abstract decide(ctx: BrainContext): Action | null;
}

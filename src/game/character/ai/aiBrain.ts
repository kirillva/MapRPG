/**
 * Базовый класс ИИ-логики: решает действия (Brain.decide), не выполняет их.
 * ИИ обязан действовать каждый ход — decide не возвращает null.
 * Наследники: WanderBrain и будущие chase/flee/patrol.
 */
import type { Brain, BrainContext } from "../../turns/brain";
import type { Action } from "../../turns/action";

export abstract class AIBrain implements Brain {
  abstract decide(ctx: BrainContext): Action;
}

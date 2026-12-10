import { describe, expect, it } from "vitest";
import { GameWorld } from "./world";
import type { BattleScene } from "./scene";
import type { Action } from "./turns/action";
import type { Character } from "./character/character";

const stubScene = (calls: Action[]): BattleScene =>
  ({
    playerActed: (action: Action, _actor: Character): void => {
      calls.push(action);
    },
  }) as unknown as BattleScene;

describe("GameWorld", () => {
  it("act маршрутизирует действие в текущую сцену", () => {
    const calls: Action[] = [];
    const game = new GameWorld({ friendlyFire: false }, stubScene(calls));
    const hero = {} as Character;

    game.act({ kind: "wait" }, hero);

    expect(calls.length).toBe(1);
    expect(calls[0].kind).toBe("wait");
  });

  it("setScene переключает текущую сцену", () => {
    const first: Action[] = [];
    const second: Action[] = [];
    const game = new GameWorld({ friendlyFire: false }, stubScene(first));

    game.setScene(stubScene(second));
    game.act({ kind: "wait" }, {} as Character);

    expect(first.length).toBe(0);
    expect(second.length).toBe(1);
    expect(game.currentScene).toBeDefined();
  });

  it("правила принадлежат миру и доступны логике", () => {
    const game = new GameWorld({ friendlyFire: true }, stubScene([]));
    expect(game.rules.friendlyFire).toBe(true);
  });
});
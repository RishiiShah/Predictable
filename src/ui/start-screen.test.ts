import { beforeEach, describe, expect, it } from "vitest";
import { renderStartScreen } from "./start-screen";

describe("renderStartScreen", () => {
  let root: HTMLDivElement;

  beforeEach(() => {
    root = document.createElement("div");
    renderStartScreen(root);
  });

  it("introduces the game, its duration, and local-only answer storage", () => {
    expect(root.querySelector("h1")?.textContent).toBe("How predictable are you?");
    expect(root.textContent).toContain("3–5 minutes");
    expect(root.textContent).toContain("Answers stay on this device");
  });

  it("offers a single primary action and hides decorative art from assistive technology", () => {
    expect(root.querySelectorAll("button")).toHaveLength(1);
    expect(root.querySelector("button")?.textContent).toBe("Play");
    expect(root.querySelector(".opponent")?.getAttribute("aria-hidden")).toBe("true");
  });
});

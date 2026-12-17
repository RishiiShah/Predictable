import { describe, expect, it } from "vitest";
import { BUNDLED_QUESTIONS, CATEGORIES, generateDeck } from "./deck";
import { CURRENT_DECK_VERSION } from "./prng";

describe("Prompt bank & deck generator", () => {
  it("ships 36 valid prompts across 3 categories under 30 words each", () => {
    expect(BUNDLED_QUESTIONS).toHaveLength(36);

    const ids = new Set<string>();
    const optionIds = new Set<string>();

    for (const category of CATEGORIES) {
      const inCat = BUNDLED_QUESTIONS.filter((q) => q.category === category);
      expect(inCat).toHaveLength(12);
    }

    for (const q of BUNDLED_QUESTIONS) {
      expect(ids.has(q.id)).toBe(false);
      ids.add(q.id);

      const wordCount = q.prompt.trim().split(/\s+/).length;
      expect(wordCount).toBeLessThan(30);
      expect(q.options).toHaveLength(2);

      for (const opt of q.options) {
        expect(optionIds.has(opt.id)).toBe(false);
        optionIds.add(opt.id);
        expect(opt.tags.length).toBeGreaterThan(0);
      }
    }
  });

  it("produces balanced, deterministic, properly spaced decks across 1,000 seeds", () => {
    for (let i = 0; i < 1000; i += 1) {
      const seed = `seed-${i}`;
      const deckA = generateDeck(seed, CURRENT_DECK_VERSION);
      const deckB = generateDeck(seed, CURRENT_DECK_VERSION);

      expect(deckA).toEqual(deckB);
      expect(deckA.all).toHaveLength(18);
      expect(deckA.warmup).toHaveLength(6);
      expect(deckA.scored).toHaveLength(12);

      // 18 unique prompts
      const promptIds = new Set(deckA.all.map((d) => d.question.id));
      expect(promptIds.size).toBe(18);

      // 6 per category
      for (const category of CATEGORIES) {
        expect(
          deckA.all.filter((d) => d.question.category === category),
        ).toHaveLength(6);
      }

      // Blocks of 3 with one of each category
      for (let b = 0; b < 6; b += 1) {
        const block = deckA.all.slice(b * 3, b * 3 + 3);
        const blockCats = new Set(block.map((d) => d.question.category));
        expect(blockCats.size).toBe(3);
      }

      // Matched pairs in scored blocks 1 and 3 (indices 0..2 and 6..8 of scored)
      const pairsSeen = new Map<string, number[]>();
      deckA.scored.forEach((dealt, scoredIdx) => {
        if (dealt.question.pairId) {
          const list = pairsSeen.get(dealt.question.pairId) ?? [];
          list.push(scoredIdx);
          pairsSeen.set(dealt.question.pairId, list);
        }
      });

      expect(pairsSeen.size).toBe(3);
      for (const indices of pairsSeen.values()) {
        expect(indices).toHaveLength(2);
        const firstIdx = indices[0]!;
        const secondIdx = indices[1]!;
        expect(firstIdx).toBeLessThan(3);
        expect(secondIdx).toBeGreaterThanOrEqual(6);
        expect(secondIdx).toBeLessThan(9);
        expect(firstIdx % 3).toBe(secondIdx % 3);
        expect(secondIdx - firstIdx - 1).toBeGreaterThanOrEqual(3);
      }
    }
  });
});

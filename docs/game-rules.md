# Game rules

This document defines the game mechanics from the PRD. PRD sections 3 through 5 are the source of truth.

## Terms

| Term | Meaning |
| --- | --- |
| Prompt | One original question with two options. |
| Option | One of the two answers in a prompt. |
| Choice | The player's selected option and its screen side. |
| Side | The screen position of an option: `left` or `right`. |
| Warm-up | The first six unscored choices. |
| Scored round | One of the twelve choices with a frozen prediction. |
| Prediction | The machine's guess of the player's side for one scored round. |
| Frozen prediction | The prediction, evidence counts, and round ID stored before input. |
| Hit | A scored round where the prediction matches the player's side. |
| Miss | A scored round where the prediction differs from the player's side. |
| Predictor | The online player who locks a guess for the current round. |
| Chooser | The online player who picks an option in the current round. |
| Dodge | An online round where the chooser picks a side that differs from the guess. |

Use these terms consistently in code, tests, and copy.

## Game flow

```mermaid
flowchart TD
    Start["Start"] --> WarmUp["Warm-up: 6 unscored choices"]
    WarmUp --> FaceOff["Face-off: 12 scored rounds"]
    FaceOff --> Freeze["Freeze prediction, evidence counts, and round ID"]
    Freeze --> Sealed["Show sealed prediction and enable both options"]
    Sealed --> Choose["Accept first choice only"]
    Choose --> Reveal["Reveal prediction and award one point"]
    Reveal --> Next["Wait for Next"]
    Next -->|Rounds remain| Freeze
    Next -->|After round 12| Report["Show report and title"]
    Report --> Rematch["Offer Same questions, New game, and sharing"]
```

Each game draws 18 prompts: 6 warm-up choices and 12 scored rounds, with six prompts per category. Warm-up choices award no points and train the machine.

## Live 1v1 duels

Live duels are a disclosed scope change from the static-only PRD. Two players share a room code and play the twelve scored prompts together.

- Seat 1 predicts in odd rounds. Seat 2 predicts in even rounds.
- The predictor locks a guess first. The chooser picks after the guess is sealed.
- The server hides the sealed guess from the chooser until the reveal.
- The server accepts only the active seat and the first action per step.
- Each completed round awards one point.
- A hit pays the predictor. A miss or dodge pays the chooser.
- The higher score after twelve rounds wins. A 6–6 score is a draw.
- Both players must accept a rematch. A rematch uses a new seed and deck.
- Either player can leave. Leave resets the room to the lobby.
- The server stores room state for reconnect. Empty rooms clear their storage.

The online duel uses the same prompt bank and seeded deck generator as solo play. It awards no warm-up points and does not run the solo report titles.

## Deck and seed

The bundle ships 36 original prompts across three categories. Each game draws six prompts per category without replacement. Shuffle prompts in blocks of three with one prompt per category. Randomize left and right placement independently. A deck version and seed reproduce the deck and placement for friends.

### Categories

| Category | Example choice | What the game tracks |
| --- | --- | --- |
| `risk` | Take 40 arcade tickets or flip a coin for 100 or zero. | Guaranteed vs gamble. |
| `curiosity` | Read the last page of a mystery now or wait until you finish. | Reveal vs wait. |
| `social` | Choose a dinner place alone or call another vote after 40 minutes. | Decide alone vs defer to group. |

### Prompt records

Store each prompt with these fields.

| Field | Rule |
| --- | --- |
| `id` | Stable unique prompt identifier. |
| `category` | One of `risk`, `curiosity`, or `social`. |
| `prompt` | Display text in under 30 words. |
| `options` | Two options with stable `id`, `text`, and `tags`. |

Follow these authoring rules.

- Write each prompt in under 30 words.
- Keep both options plausible.
- Do not make one side consistently funnier.
- Use fictional stakes.
- Give each prompt an ID, category, two stable option IDs, tags, and display text.
- Separate option meaning from screen position.

### Matched pairs

Each scored deck includes one matched pair per category. The two matched prompts must have at least three intervening rounds. Keep odds and outcomes identical across each pair.

Risk example:

| First prompt | Second prompt |
| --- | --- |
| Keep 40 of 100 tickets, or gamble for all 100. | Lose 60 of 100 tickets, or take a 50% chance to lose everything and otherwise keep all 100. |

Select one matched pair per category before filling the deck. Reserve the pair slots in scored blocks one and three at the same category position. Fill all remaining slots after reservation. Keep other matched pairs out of that run.

## Prediction model

The machine learns only from choices in the current run. It uses no pretrained model, external inference, or cross-player data. Earlier answers include warm-up choices and completed scored rounds.

For each scored round, compute the probability of choosing the `left` option. Use earlier answers only.

| Signal | Weight | Estimate of the probability of `left` |
| --- | --- | --- |
| Category preference | 60% | `(prior choices matching the left option's tag + 1) / (prior answers in this category + 2)` |
| Side preference | 25% | `(prior left picks + 1) / (prior answers + 2)` |
| Switching | 15% | `switching = (prior side switches + 1) / (prior adjacent transitions + 2)`. Use `switching` after a `right` pick; otherwise use `1 - switching`. |

A prior choice matches the left option's tag when the chosen option carries that tag. Prior adjacent transitions count consecutive pairs of earlier choices.

Combine the three estimates with a weighted average:

```text
probabilityLeft = 0.60 × categoryPreference + 0.25 × sidePreference + 0.15 × switchingEstimate
```

Predict `left` when `probabilityLeft > 0.5` and `right` when `probabilityLeft < 0.5`. Resolve an exact tie with a seeded coin flip. Explain the largest weighted contribution away from 0.5 in plain language. Treat `abs(probabilityLeft - 0.5) <= 0.05` as within 0.05 of even. Say “That was practically a coin toss.” in that case.

### Freeze and reveal order

```mermaid
sequenceDiagram
    participant Player
    participant UI
    participant Engine
    Engine->>Engine: Freeze prediction, evidence counts, and round ID
    UI-->>Player: Show sealed prediction and enable both options
    Player->>UI: Select one option
    UI->>Engine: Submit first choice
    Engine->>Engine: Reveal prediction and score choice
    Engine->>Engine: Update history
    UI-->>Player: Show reveal and wait for Next
```

A refresh restores the frozen record without a new prediction. A double tap or refresh cannot award extra points.

## Scoring

A hit earns the machine one point. A miss earns the player one point. Seven points guarantees a win. Six each is a draw. Always play all twelve rounds.

Calculate `hitRate = hits / 12`. Predictability score is the rounded percentage `Math.round(hitRate * 100)`. Eight hits give 67%. Display the raw count beside the score, such as `8/12`. Random guessing averages six hits over twelve binary choices. One short run cannot prove a stable trait or model learning.

## Report

Generate every report line from local templates. Back every joke with a recorded choice. Use dry humor, and let the machine admit defeat. Never invent a fact about the player.

Lead with the winner, score, and funniest supported observation. Show the title, category breakdown, round history, and sharing controls. Let the player tap the title to see its evidence.

### Denominators

- Use all 18 choices for preference counts.
- Use only the 12 scored choices for accuracy.
- Label both denominators in the report.
- Show machine hits out of four for each category.
- Show the longest hit streak.
- Provide an expandable list of predictions versus choices.

### Titles

Award the first matching title in this order.

| Order | Title | Rule |
| --- | --- | --- |
| 1 | The Plot Twist | The machine missed all final four rounds. |
| 2 | Mystery Box Regular | The player made at least five gambles. |
| 3 | Spoiler Enthusiast | The player made at least five immediate reveals. |
| 4 | Committee Chair | The player made at least five group decisions. |
| 5 | Creature of Habit | The player chose the same screen side at least 14 times. |
| 6 | Under Further Investigation | No earlier rule applies. |

Evaluate title counts across all 18 choices, except rules that name scored rounds. Map gambles, immediate reveals, and group decisions to stable prompt option tags. Define those tags in the prompt data before counting titles.

### Matched pairs in the report

Show which choices changed when the wording changed. Do not claim that wording caused the change. Never infer intent, intelligence, mental health, or population percentiles.

### Optional self-report

Ask “Were you trying to fool me?” after scoring, if enabled. Use the self-reported answer for a closing joke only.

## Sharing

Generate a 1080 × 1350 PNG with Canvas. Include the title, score, one observation, and site address. Preview the card before sharing. Offer download and copyable text when native sharing is unavailable.

Put only the deck version and seed in the challenge URL fragment. A friend link opens the same deck with a fresh machine. Friends compare cards manually. Show a new game offer with an explanation for invalid or obsolete links. Send no answer data in requests, links, or card metadata.

## Implementation decisions

The PRD leaves these details open. Record each choice in code and tests.

| Topic | Decision |
| --- | --- |
| No previous side | Use `0.5` as the switching estimate. |
| Tie-break seed | Derive the coin flip from deck version, seed, and round ID. |
| Card site address | Read the site address from app configuration. |

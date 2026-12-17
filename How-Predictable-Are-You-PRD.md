# How Predictable Are You?

**Product requirements · v1.0 · Web · $0 operating budget**

> Give me six choices to learn your habits. Then try to beat me twelve times.

A three-to-five-minute browser game for curious people and competitive group chats. A tiny opponent studies the player's choices, locks in a guess before every scored round, and explains its best reads afterward. The player gets a personalized report and a rematch link.

## 1. What makes it fun

The turning point comes when someone starts deliberately doing the opposite of what they normally would. Can the opponent catch on? Give it a dry sense of humor and let it admit defeat. Every joke about a player must be backed by something they actually did.

**Example reveal**

> You picked the mystery box. So did I.  
> You've taken the gamble three times in a row. At this point, the box could be empty.  
> **You 2 · Machine 3**

If the machine misses, it can say “I had a whole speech prepared about how predictable you are.”

## 2. First playthrough

| Screen | Required behavior |
| --- | --- |
| Start | Show the premise, duration, “Answers stay on this device” and one Play button. No account, tutorial carousel or permissions. |
| Warm-up | Six quick decisions, two per category. Show progress and explain that these answers train the opponent. No points. |
| Face-off | Twelve binary decisions. Show the running score, round number and a sealed prediction. Enable both choices only after the guess is locked. |
| Reveal | Flip the prediction, highlight both picks in text, award one point and show a short reaction. Wait for Next. Offer a collapsible explanation. |
| Report | Lead with the winner, score and funniest supported observation. Follow with category breakdown, round history and sharing controls. |
| Rematch | Offer “Same questions” and “New game.” Both reset the opponent. A friend link opens the same deck with a fresh opponent. |

No countdown. Players can take as long as they want. Refresh resumes the last completed step when session storage works. Restart requires confirmation during a run.

## 3. Question design

Ship **36 original prompts** across three categories. Each game draws six per category without replacement. Shuffle in blocks of three containing one of each category. Randomize left/right placement independently. A versioned seed reproduces the deck and placement for friends.

| Category | Example choice | What the game tracks |
| --- | --- | --- |
| Risk | Take 40 arcade tickets or flip a coin for 100 or zero | Guaranteed vs gamble |
| Curiosity | Read the last page of a mystery now or wait until you finish | Reveal vs wait |
| Social decisions | Your group has spent 40 minutes picking dinner. Choose a place yourself or call another vote | Decide alone vs defer to group |

Write each prompt in under 30 words. Keep both options plausible and avoid a consistently funnier choice on one side. Use fictional stakes. Give each prompt an ID, category, two stable option IDs, category tags and display text. Separate option meaning from screen position.

Include one matched pair per category in the scored deck, separated by at least three intervening rounds. Example risk pair: keep 40 of 100 tickets or gamble for all 100, then later lose 60 of 100 or take a 50% chance of losing everything and otherwise keep all 100. Keep odds and outcomes identical. Select the pair first, reserve slots in scored blocks one and three at the same category position, then fill remaining slots. Keep other matched pairs out of that run.

## 4. Prediction and scoring

Use a small, explainable online model written in TypeScript. It learns only from the current run. No pretrained model, external inference or cross-player data.

For each round calculate three estimates of the probability of choosing the **left** option from earlier answers only.

| Signal | Calculation |
| --- | --- |
| Category preference | (prior choices matching the left option's category tag + 1) / (prior answers in this category + 2) |
| Side preference | (prior left picks + 1) / (prior answers + 2) |
| Switching | (prior side switches + 1) / (prior adjacent transitions + 2). Use this value if the previous pick was right, otherwise use one minus this value. |

Start with weights of 60%, 25% and 15% respectively. Predict left above 0.5 and right below it. Resolve exact ties with a seeded coin flip. Explain the largest weighted contribution away from 0.5 in plain language. For weak guesses within 0.05 of even, say “That was practically a coin toss.”

**Order matters.** Compute and freeze the guess, evidence counts and round ID before accepting input. Show the sealed state. Accept only the first choice, reveal the frozen guess, score it, then update history. Preserve the frozen record on refresh. A local game is open to inspection through developer tools. Keep competition casual.

- Correct guess earns the machine one point. A miss earns the player one.
- Seven points wins. Six each is a draw. Always play all twelve.
- Predictability score = rounded percentage of correct machine guesses. Eight hits gives 67%. Display the raw count alongside it.
- Random guessing averages six hits over twelve binary choices. A single short run cannot establish a stable personality trait or prove the model learned anything.

## 5. Generated report

> **The machine won 8–4.** It got every gamble right and completely misread your dinner plans.  
> **Title earned — Mystery Box Regular**  
> You took the gamble 5 out of 6 times, even when the safe option moved sides.

Generate the report from local templates. Use all 18 choices for preference counts and only the 12 scored choices for accuracy. Label both denominators. Show the machine's hits out of four for each category, the longest correct streak and an expandable list of guesses versus choices.

Award one title using the first matching rule below. Let the player tap it to see the evidence.

| Title | Rule |
| --- | --- |
| The Plot Twist | Machine missed all final four rounds |
| Mystery Box Regular | At least five gambles |
| Spoiler Enthusiast | At least five immediate reveals |
| Committee Chair | At least five group decisions |
| Creature of Habit | Same screen side at least 14 times |
| Under Further Investigation | No earlier rule applies |

For matched pairs show which choices changed when wording changed. Avoid claiming wording caused the switch. Never infer intent, intelligence, mental health or population percentiles. Optionally ask “Were you trying to fool me?” after scoring and use the self-reported answer for a closing joke.

**Sharing.** Generate a 1080 × 1350 PNG using Canvas with title, score, one observation and the site address. Preview before sharing. Offer download and copyable text if native sharing is unavailable. A challenge URL contains only deck version and seed in the fragment. Friends compare their cards manually. Invalid or obsolete links offer a new game with an explanation.

## 6. Look and feel

Use a tiny arcade scoreboard, warm off-white background, black type and a cobalt opponent with two expressive eyes. Give the machine three reactions — smug, nervous and stunned. Use original inline SVG and CSS. Keep the sealed prediction in view so the reveal feels fair. No fake loading screen.

Support 320px-wide screens, touch targets of at least 44px, keyboard controls, visible focus, screen-reader announcements and reduced motion. Never rely on color alone. Keep Next separate from answer buttons to prevent accidental taps.

## 7. Free architecture and privacy

| Need | Choice | Cost control |
| --- | --- | --- |
| Application | Vite, TypeScript, HTML and CSS | Build locally with open-source tools |
| Content and scoring | Bundled JSON, pure TypeScript functions | No API keys or model downloads |
| Session | Browser sessionStorage, memory fallback | No database or account |
| Art and export | Original SVG, system fonts, browser Canvas | No stock assets, paid fonts or image APIs |
| Tests | Vitest and Playwright run locally | No hosted CI required |
| Hosting | Cloudflare Pages Free, included pages.dev address | Upload static dist directory only |

Run npm run build locally and deploy dist using Pages Direct Upload. Do not include Functions, Workers, paid add-ons, analytics scripts, external CDNs or a purchased domain. Keep the production build under 2 MB. If a free limit is reached, defer deployment or serve the same files locally. Never upgrade automatically.

Cloudflare documents free unlimited static requests and 500 builds per month on Pages Free. These terms can change. Recheck before launch. The game must remain playable from any static HTTP server.

The app sends no answers or scores to a server. Hosting still involves ordinary web requests. Clear the session on reset. If storage is blocked, continue in memory and explain that refreshing loses progress. No tracking, ads or paid features.

[Cloudflare pricing](https://developers.cloudflare.com/pages/functions/pricing/) · [Free plan limits](https://developers.cloudflare.com/pages/platform/limits/) · [Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/)

## 8. Build order and release criteria

1. **Prove the game.** Build the deck generator, frozen guesses and score loop first. Test constant-left, alternating-side, consistent-category and random players. Compare against a random baseline before adjusting weights.
2. **Make the result personal.** Write all prompts and title rules. Add the opponent, report and round history. Verify every generated claim against the recorded game.
3. **Make it shareable.** Add card export, seeded links, recovery, accessibility and static deployment.

### Launch checklist

- Across 1,000 seeds, every game contains 18 unique prompts, balanced categories and correctly spaced pairs. The same seed and version reproduce the same game.
- Changing a future answer cannot affect any earlier prediction. Double taps and refreshes never award extra points. Test 0, 6 and 12 machine hits.
- Over 10,000 simulated fair random games, average accuracy falls between 49% and 51%. The opponent beats chance on constant-side and consistent-category simulations. Investigate failures before launch.
- Complete a run with networking disabled after initial load. Verify no answer data appears in requests, links or exported card metadata.
- Test mobile Safari, desktop Chrome and Firefox, including keyboard-only play, blocked storage and unavailable native sharing.
- In a ten-person playtest, target eight unassisted finishes within five minutes, six people who can explain one prediction, and four voluntary rematches or shares. Record results manually with consent. These are targets, not measured outcomes.

**Later experiments** — A daily shared deck, pass-and-play duels and a mode where players predict a friend's answers. Defer live matchmaking, global rankings and population comparisons until there is a reason to maintain shared infrastructure.

# Interface and accessibility

This document defines screens, visual tone, and accessibility. The PRD sections 2 and 6 are the source of truth. Online duel screens are a disclosed scope change.

## Solo screens

| Screen | Required behavior |
| --- | --- |
| Start | Show the premise, duration, “Answers stay on this device”, and one Play button. Offer room create and join controls without accounts. |
| Warm-up | Show six quick decisions with two per category and visible progress. Explain that these answers train the machine. Award no points. |
| Face-off | Show twelve binary decisions with the running score and round number. Show the sealed prediction. Enable both choices only after the prediction freezes. |
| Reveal | Flip the prediction and highlight both picks in text. Award one point and show a short reaction. Wait for Next. Offer a collapsible explanation. |
| Report | Lead with the winner, score, and funniest supported observation. Follow with the title, category breakdown, round history, and sharing controls. |
| Rematch | Offer “Same questions” and “New game”, and reset the machine for both. |

## Online duel screens

| Screen | Required behavior |
| --- | --- |
| Join room | Ask for a player name. Show the room code. Offer “Play solo instead”. |
| Lobby | Show the room code, room link, Copy room link button, and Leave room button. Start the match when a second player joins. |
| Predictor turn | Show the prompt and both choices. Show “LOCK IN YOUR READ”. Enable choices only for the predictor. |
| Chooser wait | Show “{name} IS THINKING” and disabled choices. Hide the predictor’s sealed guess. |
| Chooser turn | Show “GUESS SEALED · YOUR TURN” and enable choices for the chooser only. |
| Predictor wait | Show the locked guess option and wait for the chooser. |
| Reveal | Show both picks, the outcome badge, the point winner, and Next. Mark hits and dodges with text and symbols. |
| Report | Show the winner, score, both player stats, round history, Rematch, and Leave room. Start a rematch only after both players accept. |
| Connection states | Show connecting, reconnecting, opponent disconnected, and server unavailable states. Offer retry or return to start. |
| Room full | Explain that the room already has two players. Offer “Back to start”. |

The lobby and match screens show a short note near online controls. The note says online choices go to the room server. Solo play keeps its local-only note.

## Run controls

- Use no countdown.
- Let players take as long as they want.
- Resume the last completed step after refresh when session storage works.
- Online duels restore the same room seat after refresh when a seat token exists.
- Require confirmation before restart or leave during a run.
- Keep the Next button separate from the answer buttons.
- Support `ArrowLeft` and `1` for left choices. Support `ArrowRight` and `2` for right choices.
- Support `Enter` for Next during reveal when focus is not on a button or summary.
- Use “Same questions” to replay the solo deck with a fresh machine.
- Use “New game” to generate a new seed and a fresh machine.
- Provide no fake loading screen.

## Look and feel

Use an arcade-scoreboard look, a warm off-white background, black type, and a cobalt machine. Current tokens in `src/style.css` are `#f7f3eb` for paper, `#17191f` for ink, and `#3158d5` for cobalt.

Draw the machine with original inline SVG and CSS. Give it two expressive eyes and three reactions: smug, nervous, and stunned. Keep the sealed prediction visible during the face-off. Use system fonts and no stock assets or image APIs.

Online duel screens reuse the scoreboard, sealed prediction, outcome badge, and report styles. Room codes and room links use clear labels and readable monospace text.

## Accessibility

- Support screens as narrow as 320px without horizontal scrolling.
- Make every touch target at least 44px.
- Support keyboard-only play for solo and online duels.
- Show a visible focus indicator on every control.
- Announce round results and score changes to screen readers.
- Respect `prefers-reduced-motion`.
- Never use color alone to carry meaning.
- Mark decorative art with `aria-hidden`.
- Move focus only where the action needs it.
- Show errors with text and `role="alert"` where needed.
- Test on mobile Safari, desktop Chrome, and Firefox.
- Test with blocked storage and unavailable native sharing.

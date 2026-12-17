# Interface and accessibility

This document defines screens, visual tone, and accessibility from PRD sections 2 and 6.

## Screens

| Screen | Required behavior |
| --- | --- |
| Start | Show the premise, duration, “Answers stay on this device”, and one Play button. Do not request an account, show a tutorial carousel, or ask for permissions. |
| Warm-up | Show six quick decisions with two per category and visible progress. Explain that these answers train the machine. Award no points. |
| Face-off | Show twelve binary decisions with the running score and round number. Show the sealed prediction. Enable both choices only after the prediction freezes. |
| Reveal | Flip the prediction and highlight both picks in text. Award one point and show a short reaction. Wait for Next. Offer a collapsible explanation. |
| Report | Lead with the winner, score, and funniest supported observation. Follow with the title, category breakdown, round history, and sharing controls. |
| Rematch | Offer “Same questions” and “New game”, and reset the machine for both. |

## Run controls

- Use no countdown.
- Let players take as long as they want.
- Resume the last completed step after refresh when session storage works.
- Require confirmation before restart during a run.
- Keep the Next button separate from the answer buttons.
- Use “Same questions” to replay the deck with a fresh machine.
- Use “New game” to generate a new seed and a fresh machine.
- Provide no fake loading screen.

## Look and feel

Use an arcade-scoreboard look, a warm off-white background, black type, and a cobalt machine. Current tokens in `src/style.css` are `#f7f3eb` for paper, `#17191f` for ink, and `#3158d5` for cobalt.

Draw the machine with original inline SVG and CSS. Give it two expressive eyes and three reactions: smug, nervous, and stunned. Keep the sealed prediction visible during the face-off. Use system fonts and no stock assets or image APIs.

## Accessibility

- Support screens as narrow as 320px without horizontal scrolling.
- Make every touch target at least 44px.
- Support keyboard-only play.
- Show a visible focus indicator on every control.
- Announce round results and score changes to screen readers.
- Respect `prefers-reduced-motion`.
- Never use color alone to carry meaning.
- Test on mobile Safari, desktop Chrome, and Firefox.
- Test with blocked storage and unavailable native sharing.

# Card Hunt

A 5 by 5 grid of cards and 90 seconds on the clock. Swipe across touching cards to make poker hands.

**Play it:** https://alecswang.github.io/card-hunt/

## How to play

1. Swipe across 2 to 5 touching cards. Diagonals count.
2. Green means the swipe is a hand. Let go to score.
3. Score again within 5 seconds for a speed bonus. It starts at 2X and fades to 1X.

Cards marked 2X, 4X or 8X multiply the hand they are part of. A swipe with no spare cards pays 50% extra. A straight or better adds seconds to the clock.

## Run it

Open `index.html` in a browser. There is no build step.

The rules live in `hands.js` and have tests:

```
node test.js
```

## Visits

The page counts visits with GoatCounter. It sets no cookies and collects no personal data.

## Credits

The fonts are Orbitron and Montserrat, both under the SIL Open Font License. The licence texts are in `fonts/`.

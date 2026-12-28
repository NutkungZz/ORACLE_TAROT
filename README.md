# ORACLE_TAROT

A Celtic Cross Tarot reading web application. Select 10 cards and receive a formatted reading that you can copy and paste to Claude for interpretation.

## Features

- **78 Tarot Cards**: Complete deck with Major and Minor Arcana
- **Celtic Cross Spread**: Traditional 10-card layout
- **Your Question**: Ask a specific question, which goes into the exported reading
- **Fair Shuffle**: Unbiased Fisher-Yates shuffle using the browser's cryptographic random source; order and orientation are both fixed before you pick
- **Optional Reversals**: Switch reversed cards on or off before shuffling
- **Ribbon Spread**: All 78 cards on one screen, overlapping; pulled cards stand out of the row (the ribbon wraps to 2 or 3 rows on narrow screens)
- **Guided Picking**: Each pick names the position it is for, with undo and reshuffle; the results show which card in the spread each one was
- **Spread Analysis**: Counts suits, Major Arcana and reversals, and flags only patterns that are unusual for a random draw
- **Copy to Claude**: Export your reading for AI interpretation

## How to Use

1. Open `index.html` in your web browser
2. Write your question (or leave it blank for a general reading) and click "Shuffle the Cards"
3. Reshuffle as often as you like, then slide along the spread and pull 10 cards, one position at a time
4. View your Celtic Cross layout
5. Copy the formatted reading text
6. Paste to Claude for your personalized interpretation

## Files

- `index.html` - Main application page
- `styles.css` - Styling and Celtic Cross layout
- `reading.js` - Shuffle, spread analysis and reading text (no DOM access)
- `app.js` - Screens and card selection
- `tarot-data.js` - Complete tarot card database
- `tests/reading.test.js` - Tests, run with `node --test` (Node 18+)
- `CLAUDE.MD` - Development documentation

## Celtic Cross Positions

1. Present Situation
2. Challenge
3. Distant Past
4. Recent Past
5. Best Outcome
6. Immediate Future
7. Internal Factors
8. External Factors
9. Hopes and Fears
10. Final Outcome

Cards 1 and 2 cross in the centre, 3 lies below, 4 to the left, 5 above and 6 to the right. Cards 7 to 10 form the staff, from bottom to top.

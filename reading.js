// Drawing and reading logic. No DOM access here, so it can be tested in Node
// (see tests/reading.test.js).

const SPREAD_SIZE = 10;

const SUIT_ELEMENTS = {
    Wands: 'Fire: drive, work, ambition',
    Cups: 'Water: emotions, relationships',
    Swords: 'Air: thought, conflict, decisions',
    Pentacles: 'Earth: money, body, practical matters'
};

const COURT_RANKS = ['Page', 'Knight', 'Queen', 'King'];

// Positions that are read against each other in a Celtic Cross
const POSITION_LINKS = [
    { positions: [1, 2], meaning: 'the heart of the matter: the situation and what crosses it' },
    { positions: [3, 4, 1, 6], meaning: 'the timeline: root cause, recent past, present, near future' },
    { positions: [7, 8], meaning: 'inner attitude against outside influences' },
    { positions: [7, 9], meaning: 'whether the attitude serves or undermines the hopes and fears' },
    { positions: [5, 10], meaning: 'best possible outcome against where things are heading now' }
];

// Uniform integer in [0, max). Rejection sampling avoids the modulo bias that
// a plain "random % max" would give to the lower numbers.
function randomInt(max) {
    const range = 2 ** 32;
    const limit = range - (range % max);
    const buffer = new Uint32Array(1);
    do {
        crypto.getRandomValues(buffer);
    } while (buffer[0] >= limit);
    return buffer[0] % max;
}

// Fisher-Yates shuffle
function shuffleArray(array) {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = randomInt(i + 1);
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
}

// Order and orientation are both fixed here, as in a physical deck, so the
// card the user picks is fully determined by where it lies in the spread.
function shuffleDeck(cards, useReversals = true) {
    return shuffleArray(cards).map(card => ({
        card,
        orientation: useReversals && randomInt(2) === 1 ? 'reversed' : 'upright'
    }));
}

function cardMeaning(item) {
    return item.orientation === 'upright' ? item.card.upright : item.card.reversed;
}

function cardRank(card) {
    return card.suit === 'Major Arcana' ? null : card.name.split(' of ')[0];
}

function countBy(values) {
    const counts = {};
    values.forEach(value => { counts[value] = (counts[value] || 0) + 1; });
    return counts;
}

// Describe the spread as a whole. Only patterns that turn up in roughly one
// reading in ten or fewer are called notable; commoner ones (a missing suit,
// a pair of the same number) are what chance normally produces.
function analyzeSpread(items, useReversals = true) {
    const cards = items.map(item => item.card);
    const suits = countBy(cards.map(card => card.suit));
    const ranks = countBy(cards.map(cardRank).filter(Boolean));
    const majors = suits['Major Arcana'] || 0;
    const reversed = items.filter(item => item.orientation === 'reversed').length;
    const courts = COURT_RANKS.reduce((sum, rank) => sum + (ranks[rank] || 0), 0);

    const notable = [];
    if (majors >= 5) {
        notable.push(`${majors} Major Arcana: major life themes, less under day-to-day control`);
    }
    if (majors === 0) {
        notable.push('No Major Arcana: everyday matters, largely in your own hands');
    }
    Object.entries(SUIT_ELEMENTS).forEach(([suit, element]) => {
        if (suits[suit] >= 5) {
            notable.push(`${suits[suit]} ${suit} (${element})`);
        }
    });
    Object.entries(ranks).forEach(([rank, count]) => {
        if (count >= 3) {
            notable.push(`${rank} appears ${count} times`);
        }
    });
    if (courts >= 5) {
        notable.push(`${courts} court cards: other people play a large part`);
    }
    if (reversed >= 8) {
        notable.push(`${reversed} reversed: energy that is blocked, delayed or turned inward`);
    }
    if (useReversals && reversed <= 2) {
        notable.push(`Only ${reversed} reversed: energy is flowing openly`);
    }

    return { suits, majors, reversed, courts, notable };
}

// Generate reading text for Claude
function generateReadingText(items, question, date, useReversals = true) {
    const divider = '='.repeat(51) + '\n';
    const analysis = analyzeSpread(items, useReversals);
    const cardAt = position => {
        const item = items[position - 1];
        return item.card.name + (item.orientation === 'reversed' ? ' (reversed)' : '');
    };

    let text = 'CELTIC CROSS TAROT READING\n' + divider + '\n';
    text += `Date: ${date}\n`;
    text += `Question: ${question || 'None given (general reading)'}\n\n`;

    items.forEach((item, index) => {
        const position = celticCrossPositions[index];
        text += `Position ${position.position}: ${position.name}\n`;
        text += `Card: ${item.card.name} (${item.card.suit})\n`;
        if (useReversals) text += `Orientation: ${item.orientation.toUpperCase()}\n`;
        text += `Keywords: ${cardMeaning(item)}\n`;
        text += `Context: ${position.description}\n`;
        text += '-'.repeat(50) + '\n\n';
    });

    text += 'READ THESE POSITIONS TOGETHER\n';
    POSITION_LINKS.forEach(link => {
        const names = link.positions.map(p => `${p} ${cardAt(p)}`).join(' / ');
        text += `- ${names}: ${link.meaning}\n`;
    });

    text += '\nSPREAD AS A WHOLE\n';
    text += `- Major Arcana: ${analysis.majors} of ${SPREAD_SIZE} (average is about 3)\n`;
    Object.keys(SUIT_ELEMENTS).forEach(suit => {
        text += `- ${suit}: ${analysis.suits[suit] || 0} (average is about 2)\n`;
    });
    text += useReversals
        ? `- Reversed: ${analysis.reversed} of ${SPREAD_SIZE} (average is 5)\n`
        : '- Reversed cards are not used; judge from position and neighbouring cards whether a card helps or hinders\n';
    text += analysis.notable.length
        ? analysis.notable.map(note => `- Notable: ${note}\n`).join('')
        : '- No unusual pattern; rely on the individual cards\n';

    text += '\n' + divider;
    text += 'Please interpret this reading:\n';
    text += question
        ? '1. Answer the question directly first, in two or three sentences.\n'
        : '1. Start with the main theme of the reading, in two or three sentences.\n';
    text += '2. Explain each card in its position, and tie it to the question where there is one.\n';
    text += '3. Read the linked positions above as one story, and say where cards agree or conflict.\n';
    text += '4. Finish with practical steps, and what would change the outcome in position 10.\n';
    text += 'Use only the cards listed. Do not soften difficult cards or invent specific events,\n';
    text += 'names or dates. Where the cards are ambiguous, say so.\n';
    text += question
        ? 'Reply in the language the question is written in.\n'
        : 'Reply in the language I normally write to you in.\n';

    return text;
}

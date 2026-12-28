// Run with: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// The app uses plain <script> files, so evaluate them together as the page does
const source = ['tarot-data.js', 'reading.js']
    .map(file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8'))
    .join('\n');
const { tarotCards, celticCrossPositions, randomInt, shuffleDeck, analyzeSpread, generateReadingText } =
    new Function(`${source}; return { tarotCards, celticCrossPositions, randomInt, shuffleDeck, analyzeSpread, generateReadingText };`)();

const draw = (names, orientation = 'upright') => names.map(name => {
    const card = tarotCards.find(c => c.name === name);
    assert.ok(card, `unknown card ${name}`);
    return { card, orientation };
});

// Statistic is compared with mean + 6 standard deviations, so a fair shuffle
// fails about once in many millions of runs.
function assertUniform(counts, expected) {
    const df = counts.length - 1;
    const chi2 = counts.reduce((sum, n) => sum + (n - expected) ** 2 / expected, 0);
    assert.ok(chi2 < df + 6 * Math.sqrt(2 * df) + 10, `chi-square ${chi2.toFixed(1)} for df ${df}`);
}

test('deck has 78 distinct cards: 22 major, 14 per suit', () => {
    assert.equal(new Set(tarotCards.map(c => c.name)).size, 78);
    assert.equal(tarotCards.filter(c => c.suit === 'Major Arcana').length, 22);
    ['Wands', 'Cups', 'Swords', 'Pentacles'].forEach(suit =>
        assert.equal(tarotCards.filter(c => c.suit === suit).length, 14));
});

test('randomInt is uniform and stays in range', () => {
    const counts = Array(78).fill(0);
    for (let i = 0; i < 78000; i++) counts[randomInt(78)]++;
    assert.equal(counts.length, 78);
    assertUniform(counts, 1000);
});

test('shuffle keeps every card exactly once and leaves the source alone', () => {
    const before = tarotCards.map(c => c.id);
    const ids = shuffleDeck(tarotCards).map(item => item.card.id);
    assert.deepEqual([...ids].sort((a, b) => a - b), before);
    assert.deepEqual(tarotCards.map(c => c.id), before);
});

test('any card is equally likely at any place, upright as often as reversed', () => {
    const runs = 15600;
    const places = [0, 40, 77];
    const counts = places.map(() => Array(156).fill(0));
    for (let i = 0; i < runs; i++) {
        const deck = shuffleDeck(tarotCards);
        places.forEach((place, n) => {
            const { card, orientation } = deck[place];
            counts[n][card.id * 2 + (orientation === 'reversed' ? 1 : 0)]++;
        });
    }
    counts.forEach(perCard => assertUniform(perCard, runs / 156));
});

const ordinary = draw(['The Fool', 'Ace of Wands', 'Two of Wands', 'Ace of Cups', 'Six of Cups',
    'Seven of Swords', 'King of Swords', 'Eight of Pentacles', 'The Sun', 'Nine of Pentacles']);
ordinary.slice(0, 5).forEach(item => { item.orientation = 'reversed'; });

test('an ordinary spread has nothing notable', () => {
    const result = analyzeSpread(ordinary);
    assert.deepEqual(result.notable, []);
    assert.equal(result.majors, 2);
    assert.equal(result.reversed, 5);
});

test('unusual patterns are reported', () => {
    const { notable } = analyzeSpread(draw(['Ace of Cups', 'Ace of Wands', 'Ace of Swords', 'Page of Cups',
        'Knight of Cups', 'Queen of Cups', 'King of Cups', 'King of Wands', 'Two of Swords', 'Three of Wands'], 'reversed'));
    const all = notable.join('\n');
    assert.match(all, /No Major Arcana/);
    assert.match(all, /5 Cups/);
    assert.match(all, /Ace appears 3 times/);
    assert.match(all, /5 court cards/);
    assert.match(all, /10 reversed/);
});

test('reading text carries the question, date, all positions and matching keywords', () => {
    const text = generateReadingText(ordinary, 'ควรเปลี่ยนงานไหม', '2026-01-31');
    assert.match(text, /Question: ควรเปลี่ยนงานไหม\n/);
    assert.match(text, /Date: 2026-01-31\n/);
    celticCrossPositions.forEach(p => assert.ok(text.includes(`Position ${p.position}: ${p.name}\n`)));
    assert.ok(text.includes(`Keywords: ${ordinary[0].card.reversed}\n`));
    assert.ok(text.includes(`Keywords: ${ordinary[9].card.upright}\n`));
    assert.match(text, /- 1 The Fool \(reversed\) \/ 2 Ace of Wands \(reversed\):/);
});

test('a blank question becomes a general reading', () => {
    const text = generateReadingText(ordinary, '', '2026-01-31');
    assert.match(text, /general reading/);
    assert.doesNotMatch(text, /Answer the question directly/);
});

test('with reversals off, every card is upright and orientation is left out', () => {
    const deck = shuffleDeck(tarotCards, false);
    assert.equal(new Set(deck.map(item => item.card.id)).size, 78);
    assert.ok(deck.every(item => item.orientation === 'upright'));
    assert.doesNotMatch(analyzeSpread(deck.slice(0, 10), false).notable.join(), /reversed/);

    const text = generateReadingText(deck.slice(0, 10), '', '2026-01-31', false);
    assert.doesNotMatch(text, /Orientation:|\(reversed\)|Reversed: \d/);
    assert.match(text, /Reversed cards are not used/);
});

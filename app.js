// App State
let shuffledDeck = [];
let selectedIndices = []; // deck indices, in the order they were picked
let question = '';
let useReversals = true;

// DOM Elements
const introScreen = document.getElementById('intro-screen');
const selectionScreen = document.getElementById('selection-screen');
const resultsScreen = document.getElementById('results-screen');
const startBtn = document.getElementById('start-btn');
const continueBtn = document.getElementById('continue-btn');
const newReadingBtn = document.getElementById('new-reading-btn');
const cardDeck = document.getElementById('card-deck');
const slots = document.getElementById('slots');
const nextPosition = document.getElementById('next-position');
const nextDescription = document.getElementById('next-description');
const questionInput = document.getElementById('question-input');
const reversalsInput = document.getElementById('reversals-input');
const questionEcho = document.getElementById('question-echo');
const shuffleBtn = document.getElementById('shuffle-btn');
const undoBtn = document.getElementById('undo-btn');
const readingList = document.getElementById('reading-list');
const readingText = document.getElementById('reading-text');
const copyBtn = document.getElementById('copy-btn');
const copyStatus = document.getElementById('copy-status');

// Utility Functions
function showScreen(screen) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    screen.classList.add('active');
    window.scrollTo(0, 0);
}

function selectedCards() {
    return selectedIndices.map(index => shuffledDeck[index]);
}

// Shuffle the whole deck and clear any picks
function initializeDeck() {
    shuffledDeck = shuffleDeck(tarotCards, useReversals);
    selectedIndices = [];
    renderCardDeck();
    updateSelection();
}

// Lay the deck out face down as one overlapping ribbon
function renderCardDeck() {
    cardDeck.innerHTML = '';

    shuffledDeck.forEach((_, i) => {
        const cardBack = document.createElement('button');
        cardBack.type = 'button';
        cardBack.className = 'card-back';
        cardBack.style.setProperty('--i', i);
        // Pointer picks are handled on the deck; detail is 0 for keyboard clicks
        cardBack.addEventListener('click', event => {
            if (event.detail === 0) selectCard(i);
        });
        cardDeck.appendChild(cardBack);
    });
}

// Which card lies under the pointer. Uses the resting layout rather than the
// event target, because a lifted card moves away from the pointer.
function cardIndexAt(event) {
    const box = cardDeck.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    const cards = [...cardDeck.children];

    if (x < 0 || x > box.width || y < 0 || y > box.height) return -1;
    const rowCard = cards.find(card => y < card.offsetTop + card.offsetHeight) || cards.at(-1);
    return cards.findLastIndex(card => card.offsetTop === rowCard.offsetTop
        && x >= card.offsetLeft && x <= card.offsetLeft + card.offsetWidth);
}

function liftCard(index) {
    const lifted = cardDeck.querySelector('.lift');
    const card = selectedIndices.length < SPREAD_SIZE ? cardDeck.children[index] : undefined;
    if (lifted === card) return;
    if (lifted) lifted.classList.remove('lift');
    if (card) card.classList.add('lift');
}

// Handle card selection
function selectCard(index) {
    if (selectedIndices.includes(index) || selectedIndices.length >= SPREAD_SIZE) {
        return;
    }
    selectedIndices.push(index);
    updateSelection();
}

function undoSelection() {
    selectedIndices.pop();
    updateSelection();
}

// Bring the selection screen in line with selectedIndices
function updateSelection() {
    const count = selectedIndices.length;

    [...cardDeck.children].forEach((cardBack, i) => {
        const order = selectedIndices.indexOf(i) + 1; // 0 = not picked
        cardBack.classList.toggle('selected', order > 0);
        cardBack.dataset.order = order || '';
        cardBack.setAttribute('aria-pressed', String(order > 0));
        cardBack.setAttribute('aria-label', order
            ? `Card ${i + 1}, picked for position ${order}`
            : `Card ${i + 1} of ${shuffledDeck.length}`);
    });

    slots.innerHTML = celticCrossPositions.map(({ position, name }, i) => {
        const state = i < count ? 'filled' : i === count ? 'current' : '';
        return `<li class="${state}"><span>${position}</span>${name}</li>`;
    }).join('');

    if (count < SPREAD_SIZE) {
        const position = celticCrossPositions[count];
        nextPosition.textContent = `Card ${position.position}: ${position.name}`;
        nextDescription.textContent = position.description;
    } else {
        nextPosition.textContent = 'Your 10 cards are drawn';
        nextDescription.textContent = 'View your reading, or undo the last card';
    }

    undoBtn.disabled = count === 0;
    // Reshuffling after the first pick would discard cards already chosen
    shuffleBtn.disabled = count > 0;
    continueBtn.disabled = count < SPREAD_SIZE;
}

// Display results in Celtic Cross layout
function displayResults() {
    const items = selectedCards();
    readingList.innerHTML = '';

    items.forEach((item, index) => {
        const { card, orientation } = item;
        const position = celticCrossPositions[index];
        const orientationClass = orientation === 'reversed' ? 'reversed' : '';
        // Without reversals every card is upright, so the label says nothing
        const orientationLabel = useReversals
            ? `<span class="orientation ${orientationClass}">${orientation}</span>`
            : '';

        document.querySelector(`.card-pos-${position.position}`).innerHTML = `
            <span class="position-number">${position.position}</span>
            <div class="card-image-container">
                <img src="${card.image}" alt="${card.name}${orientationClass && ', reversed'}" class="card-image ${orientationClass}" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
                <div class="card-image-fallback" style="display: none;">
                    <div class="card-name">${card.name}</div>
                </div>
            </div>
            <div class="card-info">
                <div class="card-name-small">${card.name}</div>
                ${orientationLabel}
                <div class="position-name">${position.name}</div>
            </div>
        `;

        const row = document.createElement('li');
        row.innerHTML = `
            <div class="list-position">${position.name}</div>
            <div class="list-card">${card.name} ${orientationLabel}</div>
            <div class="list-meaning">${cardMeaning(item)}</div>
            <div class="list-source">You pulled card ${selectedIndices[index] + 1} of ${shuffledDeck.length} in the spread</div>
        `;
        readingList.appendChild(row);
    });

    questionEcho.textContent = question;
    readingText.value = generateReadingText(items, question, new Date().toLocaleDateString('en-CA'), useReversals);

    showScreen(resultsScreen);
}

// Copy to clipboard
async function copyToClipboard() {
    readingText.select();
    readingText.setSelectionRange(0, readingText.value.length); // For mobile devices

    let copied;
    try {
        await navigator.clipboard.writeText(readingText.value);
        copied = true;
    } catch (err) {
        // navigator.clipboard is missing or blocked on plain http and older browsers
        copied = document.execCommand('copy');
    }

    copyStatus.textContent = copied
        ? '✓ Copied to clipboard! Paste this to Claude for your interpretation.'
        : '✗ Failed to copy. Please select and copy manually.';
    if (copied) {
        setTimeout(() => { copyStatus.textContent = ''; }, 3000);
    }
}

// Event Listeners
startBtn.addEventListener('click', () => {
    question = questionInput.value.trim();
    useReversals = reversalsInput.checked;
    initializeDeck();
    showScreen(selectionScreen);
});

shuffleBtn.addEventListener('click', initializeDeck);

// Slide along the ribbon to lift cards, release to pull the lifted one
let pointerIsDown = false;
cardDeck.addEventListener('pointerdown', event => {
    pointerIsDown = event.button === 0;
    liftCard(cardIndexAt(event));
});
cardDeck.addEventListener('pointermove', event => liftCard(cardIndexAt(event)));
cardDeck.addEventListener('pointerup', event => {
    const index = cardIndexAt(event);
    if (pointerIsDown && index >= 0) selectCard(index);
    pointerIsDown = false;
    liftCard(-1);
});
['pointerleave', 'pointercancel'].forEach(type => cardDeck.addEventListener(type, () => {
    pointerIsDown = false;
    liftCard(-1);
}));

undoBtn.addEventListener('click', undoSelection);

continueBtn.addEventListener('click', displayResults);

copyBtn.addEventListener('click', copyToClipboard);

// Back to the first screen, so each reading starts from its own question
newReadingBtn.addEventListener('click', () => {
    questionInput.value = '';
    showScreen(introScreen);
});

// Initialize app
console.log('Oracle Tarot initialized with', tarotCards.length, 'cards');

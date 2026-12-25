// Builds a simple study pack from the notes alone when the AI is not reachable.
// It is deliberately small and predictable: no network, no randomness.

const STOP_WORDS = new Set([
    'about', 'after', 'again', 'also', 'because', 'before', 'being', 'between', 'could', 'every',
    'first', 'from', 'have', 'having', 'into', 'just', 'like', 'made', 'make', 'many', 'more',
    'most', 'much', 'must', 'only', 'other', 'over', 'same', 'should', 'some', 'such', 'than',
    'that', 'their', 'them', 'then', 'there', 'these', 'they', 'this', 'those', 'through', 'under',
    'very', 'want', 'were', 'what', 'when', 'where', 'which', 'while', 'with', 'would', 'your',
    'students', 'student', 'school', 'class', 'notes', 'chapter',
]);

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const uniqueByLower = (items) => {
    const seen = new Set();
    return items.filter(item => {
        const key = item.toLocaleLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
};

const splitSentences = (text) => text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map(sentence => sentence.trim())
    .filter(sentence => sentence.length >= 20 && sentence.length <= 320);

const cleanLine = (line) => line.replace(/^[-*•\d.)\s]+/, '').trim();

const extractTerms = (text, limit = 6) => {
    const terms = [];
    const pattern = /([A-Za-z][A-Za-z\s-]{2,32}?)\s+(?:is|are|means|refers to)\s+([^.!?\n]{8,180})/g;
    let match;
    while ((match = pattern.exec(text)) !== null && terms.length < limit) {
        const term = match[1].trim().replace(/\s+/g, ' ');
        const meaning = match[2].trim().replace(/\s+/g, ' ');
        if (term.split(' ').length > 5) continue;
        if (STOP_WORDS.has(term.toLocaleLowerCase())) continue;
        terms.push({ term, meaning });
    }
    if (terms.length > 0) return uniqueByLower(terms.map(item => item.term)).length === terms.length ? terms : terms;
    return terms;
};

export const buildLocalStudyPack = (rawNotes, subject = '') => {
    const notes = String(rawNotes || '').replace(/\r\n/g, '\n').trim();
    const firstLine = cleanLine(notes.split('\n')[0] || '').replace(/^#+\s*/, '');
    const title = (String(subject || '').trim() || firstLine || 'My study pack').slice(0, 70);

    const sentences = uniqueByLower(splitSentences(notes));
    const lines = uniqueByLower(notes.split('\n').map(cleanLine).filter(line => line.length >= 12 && line.length <= 240));

    const summary = uniqueByLower([...sentences, ...lines]).slice(0, 5);
    if (summary.length === 0) {
        summary.push(notes.replace(/\s+/g, ' ').trim().slice(0, 200) || `Notes about ${title}.`);
    }

    const terms = extractTerms(notes, 6);

    const flashcards = [];
    const usedFronts = new Set();
    const addCard = (front, back) => {
        const cleanFront = String(front || '').trim().slice(0, 400);
        const cleanBack = String(back || '').trim().slice(0, 400);
        if (!cleanFront || !cleanBack || usedFronts.has(cleanFront.toLocaleLowerCase()) || flashcards.length >= 5) return;
        usedFronts.add(cleanFront.toLocaleLowerCase());
        flashcards.push({ front: cleanFront, back: cleanBack });
    };

    terms.forEach(item => {
        addCard(`What does "${item.term}" mean?`, item.meaning);
    });

    for (const sentence of sentences) {
        if (flashcards.length >= 5) break;
        const words = sentence.split(' ');
        const keyIndex = words.findIndex(word => {
            const core = word.replace(/[^A-Za-z]/g, '');
            return core.length >= 6 && !STOP_WORDS.has(core.toLocaleLowerCase());
        });
        if (keyIndex < 0) continue;
        const keyWord = words[keyIndex].replace(/[.,;:!?]+$/, '');
        const clueSentence = sentence.replace(new RegExp(escapeRegExp(keyWord)), '_____');
        addCard(clueSentence, keyWord);
    }

    for (const line of summary) {
        if (flashcards.length >= 3) break;
        addCard(`Explain this in your own words: "${line.slice(0, 90)}"`, line);
    }
    for (const extra of terms) {
        const card = { front: `What does "${extra.term}" mean?`, back: extra.meaning };
        if (flashcards.length < 3 && !usedFronts.has(card.front.toLocaleLowerCase())) {
            usedFronts.add(card.front.toLocaleLowerCase());
            flashcards.push(card);
        }
    }

    const quiz = [];

    // Multiple-choice questions from term meanings when there are enough terms.
    if (terms.length >= 4) {
        terms.slice(0, 3).forEach((item, index) => {
            const distractors = terms
                .filter(other => other.term !== item.term)
                .slice(0, 6)
                .map(other => other.meaning.slice(0, 110))
                .filter(meaning => meaning !== item.meaning.slice(0, 110));
            const wrong = uniqueByLower(distractors).slice(0, 3);
            if (wrong.length < 3) return;
            const correct = item.meaning.slice(0, 110);
            const options = [correct, ...wrong];
            // Put the correct answer in a different spot for each question.
            const shift = index % options.length;
            const rotated = [...options.slice(shift), ...options.slice(0, shift)];
            quiz.push({
                type: 'mcq',
                question: `Which meaning fits "${item.term}"?`,
                options: rotated,
                answer: correct,
                explanation: `"${item.term}" means ${item.meaning}.`,
            });
        });
    }

    for (const card of flashcards) {
        if (quiz.length >= 5) break;
        quiz.push({
            type: 'short',
            question: card.front,
            answer: card.back,
            explanation: 'Check your answer against the flashcard.',
        });
    }

    return {
        title,
        summary: summary.slice(0, 5),
        terms: terms.slice(0, 6),
        flashcards: flashcards.slice(0, 5),
        quiz: quiz.slice(0, 5),
    };
};

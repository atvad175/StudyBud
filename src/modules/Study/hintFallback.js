// Local "Give me a clue" hints used when the AI endpoint is not reachable.
// Hint 1 never shows letters. Hint 2 shows first letters. Hint 3 shows a
// fill-in-the-blank sentence so the student still finishes the answer.

const WORD_HINTS = [
    'Look at the question again. What is the one main idea it is asking about? Try saying your first idea out loud.',
    'Think of one word that connects the question to something you already know. Say your best guess, then check it.',
    'You are almost there. Say your answer in one short sentence, then check how close it is.',
];

const skeletonWord = (word) => {
    if (word.length <= 1) return word;
    return word[0] + '_'.repeat(Math.max(1, word.length - 1));
};

const fillInWord = (word) => {
    const core = word.replace(/[^A-Za-z0-9]/g, '');
    if (core.length <= 2) return word;
    return word[0] + '_'.repeat(Math.max(1, word.length - 2)) + word[word.length - 1];
};

export const buildLocalHint = ({ answer, hintNumber = 1 }) => {
    const clean = String(answer || '').replace(/\s+/g, ' ').trim();
    const number = Math.min(3, Math.max(1, Number(hintNumber) || 1));
    const words = clean.split(' ').filter(Boolean);
    const lettersOnly = clean.replace(/[^A-Za-z]/g, '');
    const canShowLetters = lettersOnly.length >= 3 && clean.length <= 80 && words.length <= 8;

    if (!clean || (number === 2 && !canShowLetters)) {
        if (number === 1) return WORD_HINTS[0];
        if (canShowLetters) return `The answer starts like this: ${words.map(skeletonWord).join(' ')} (${words.length} word${words.length === 1 ? '' : 's'}).`;
        return 'Your answer is long. Think about the main idea in it and the key word that goes with the question.';
    }

    if (number === 1) return WORD_HINTS[0];
    if (number === 2) {
        return `The answer starts like this: ${words.map(skeletonWord).join(' ')} (${words.length} word${words.length === 1 ? '' : 's'}).`;
    }
    return `You are almost there. Fill in the blanks: ${words.map(fillInWord).join(' ')}`;
};

// Builds a simple mind map from notes or a topic when AI is not reachable.
// Small, predictable and offline.

const STOP_WORDS = new Set([
    'about', 'after', 'again', 'also', 'because', 'before', 'being', 'between', 'could', 'every',
    'first', 'from', 'have', 'having', 'into', 'just', 'like', 'made', 'make', 'many', 'more',
    'most', 'much', 'must', 'only', 'other', 'over', 'same', 'should', 'some', 'such', 'than',
    'that', 'their', 'them', 'then', 'there', 'these', 'they', 'this', 'those', 'through', 'under',
    'used', 'very', 'want', 'were', 'what', 'when', 'where', 'which', 'while', 'with', 'would',
    'your', 'plants', 'process', 'called', 'happens', 'inside', 'turn', 'turns',
]);

const titleCase = (word) => word.charAt(0).toUpperCase() + word.slice(1);

const splitClauses = (text) => String(text || '')
    .split(/[,;]|\s+(?:and|but|because|so)\s+/i)
    .map(part => part.replace(/^[-\u2022*\d.)\s]+/, '').trim())
    .filter(part => part.length >= 3);

const shorten = (text, max = 58) => {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (clean.length <= max) return clean;
    return `${clean.slice(0, max - 1).trimEnd()}\u2026`;
};

const pickTitle = (notes, subject) => {
    const cleanSubject = String(subject || '').trim();
    if (cleanSubject) return cleanSubject.slice(0, 60);
    const firstLine = (notes.split('\n').find(line => line.trim()) || '').replace(/^[-\u2022*\d.)\s#]+/, '').trim();
    if (!firstLine) return 'Mind map';
    const firstSentences = firstLine.split(/(?<=[.!?])\s+/)[0].replace(/[.!?]+$/, '');
    const words = firstSentences.split(/\s+/).filter(Boolean);
    if (words.length <= 5) return firstSentences.slice(0, 60);
    const subjectWord = words.find(word => word.replace(/[^A-Za-z]/g, '').length >= 4
        && !STOP_WORDS.has(word.replace(/[^A-Za-z]/g, '').toLowerCase()));
    return (subjectWord || words.slice(0, 4).join(' ')).replace(/[^A-Za-z0-9-]/g, '').slice(0, 40) || 'Mind map';
};

const starterMap = (title) => {
    const words = title.replace(/[^A-Za-z0-9\s-]/g, ' ').split(/\s+/).filter(word => word.length >= 3).slice(0, 4);
    return [
        { label: 'What it is', children: [`Write what ${title} means in one line`, 'Add one example from class'] },
        { label: 'Key words', children: words.length ? words.map(word => shorten(word, 30)) : ['Add the key words from your notes'] },
        { label: 'How it works', children: ['Break it into 2 or 3 steps', 'Say each step out loud'] },
        { label: 'Remember', children: ['One fact you must not forget'] },
    ];
};

export const buildLocalMindMap = (rawNotes, subject = '') => {
    const notes = String(rawNotes || '').replace(/\r\n/g, '\n').trim();
    const title = pickTitle(notes, subject);
    let branches = [];

    // 1. Lines written as "Heading: point, point" become branches directly.
    for (const line of notes.split('\n')) {
        const match = line.trim().match(/^[-*\u2022\s]*([^:]{2,40}):\s*(.+)$/);
        if (!match) continue;
        const label = match[1].trim();
        const children = splitClauses(match[2]).slice(0, 4).map(item => shorten(item));
        if (label && children.length) branches.push({ label: titleCase(label), children });
        if (branches.length >= 6) break;
    }

    // 2. Otherwise, pick key words or two-word phrases from the sentences and
    // group the matching sentences under each one.
    if (branches.length < 3) {
        const sentences = notes
            .replace(/\s+/g, ' ')
            .split(/(?<=[.!?])\s+/)
            .map(sentence => sentence.trim())
            .filter(sentence => sentence.length >= 20);
        if (sentences.length >= 3) {
            const titleWords = new Set(title.toLocaleLowerCase().split(/\s+/));
            const scores = new Map();
            const addScore = (phrase, points) => {
                const key = phrase.toLocaleLowerCase();
                if (key.length < 4 || STOP_WORDS.has(key) || titleWords.has(key)) return;
                const current = scores.get(key) || { phrase, points: 0 };
                current.points += points;
                scores.set(key, current);
            };
            for (const sentence of sentences) {
                const words = sentence.match(/[A-Za-z][A-Za-z-]+/g) || [];
                const lower = words.map(word => word.toLocaleLowerCase());
                words.forEach((word, index) => {
                    // A word the writer capitalised mid-sentence is usually a key idea.
                    if (index > 0 && /^[A-Z]/.test(word)) addScore(word, 5);
                    else if (lower[index].length >= 6 && !STOP_WORDS.has(lower[index])) addScore(lower[index], 1);
                    // Two-word phrases such as "calvin cycle" or "carbon dioxide".
                    const next = words[index + 1];
                    const looksLikeVerb = lower[index].endsWith('s') && !lower[index].endsWith('ss');
                    if (next && !looksLikeVerb && lower[index].length >= 4 && lower[index + 1].length >= 4
                        && !STOP_WORDS.has(lower[index]) && !STOP_WORDS.has(lower[index + 1])) {
                        addScore(`${word} ${next}`, 3);
                    }
                });
            }

            const ranked = [...scores.values()].sort((a, b) => b.points - a.points || b.phrase.length - a.phrase.length).slice(0, 12);
            for (const key of ranked) {
                const lower = key.phrase.toLocaleLowerCase();
                const related = sentences.filter(sentence => sentence.toLocaleLowerCase().includes(lower));
                if (!related.length) continue;
                // Do not repeat a phrase whose words are already on the map.
                if (branches.some(branch => branch.children.some(child => child.toLocaleLowerCase().includes(lower)))) continue;
                const children = related.slice(0, 3).map(sentence => {
                    const trimmed = sentence.replace(new RegExp(`^the\\s+${lower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s+`, 'i'), '');
                    return shorten(trimmed, 62);
                });
                branches.push({ label: titleCase(key.phrase), children });
                if (branches.length >= 5) break;
            }
        }
    }

    // 3. Very short input or not enough structure: give a starter map to fill in.
    if (branches.length < 3) branches = starterMap(title);

    return { title, branches: branches.slice(0, 6) };
};

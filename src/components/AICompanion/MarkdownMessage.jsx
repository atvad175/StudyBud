import React from 'react';

const INLINE_PATTERN = /(\*\*[^*\n]+\*\*|`[^`\n]+`|\*[^*\n]+\*|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\))/g;

const MATH_SYMBOLS = {
    times: '×', div: '÷', cdot: '·', pm: '±', mp: '∓', le: '≤', leq: '≤', ge: '≥', geq: '≥',
    ne: '≠', neq: '≠', approx: '≈', to: '→', rightarrow: '→', pi: 'π', degree: '°', circ: '°',
};

// Models sometimes wrap simple maths in LaTeX. Show readable symbols instead of
// raw $...$ and \\times in the chat bubble.
const humanizeMath = (raw) => {
    if (!raw || !/[$\\]/.test(raw)) return raw;
    return raw
        .replace(/\$\$([^$]+)\$\$/g, '$1')
        .replace(/\\\((.+?)\\\)/g, '$1')
        .replace(/\$([^$\n]+)\$/g, '$1')
        .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '$1/$2')
        .replace(/\\sqrt\{([^{}]+)\}/g, '√($1)')
        .replace(/\\(?:text|mathrm|mathbf)\{([^{}]+)\}/g, '$1')
        .replace(/\\(times|div|cdot|pm|mp|le|leq|ge|geq|ne|neq|approx|to|rightarrow|pi|degree|circ)\b/g, (_, command) => MATH_SYMBOLS[command] || command)
        .replace(/\^\{?2\}?/g, '²')
        .replace(/\^\{?3\}?/g, '³')
        .replace(/\^\{([^{}]+)\}/g, '^($1)');
};

const renderInline = (text, classes, keyPrefix = '') => {
    text = humanizeMath(text);
    const nodes = [];
    let lastIndex = 0;
    let match;
    let index = 0;

    while ((match = INLINE_PATTERN.exec(text)) !== null) {
        if (match.index > lastIndex) nodes.push(text.slice(lastIndex, match.index));
        const token = match[0];
        const key = `${keyPrefix}${index++}`;

        if (token.startsWith('**') && token.endsWith('**')) {
            nodes.push(<strong key={key}>{token.slice(2, -2)}</strong>);
        } else if (token.startsWith('`') && token.endsWith('`')) {
            nodes.push(<code key={key} className={classes.mdCode}>{token.slice(1, -1)}</code>);
        } else if (token.startsWith('[')) {
            const linkMatch = token.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
            if (linkMatch) {
                nodes.push(
                    <a key={key} href={linkMatch[2]} target="_blank" rel="noreferrer noopener" className={classes.mdLink}>
                        {linkMatch[1]}
                    </a>
                );
            } else {
                nodes.push(token);
            }
        } else if (token.startsWith('*') && token.endsWith('*')) {
            nodes.push(<em key={key}>{token.slice(1, -1)}</em>);
        } else {
            nodes.push(token);
        }
        lastIndex = match.index + token.length;
    }
    if (lastIndex < text.length) nodes.push(text.slice(lastIndex));
    return nodes;
};

const getHeadingClass = (classes) => classes.mdHeading || '';
const HEADING_TAGS = ['h3', 'h4', 'h5', 'h6'];

const splitTableRow = (line) => line.trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map(cell => cell.trim());

const isTableSeparator = (line) => {
    if (typeof line !== 'string' || !line.includes('-')) return false;
    const cells = splitTableRow(line);
    return cells.length > 0 && cells.every(cell => /^:?-{1,}:?$/.test(cell));
};

const isTableStart = (lines, index) => (
    typeof lines[index] === 'string' &&
    lines[index].includes('|') &&
    index + 1 < lines.length &&
    isTableSeparator(lines[index + 1])
);

const MarkdownMessage = ({ content = '', classes = {}, className = '' }) => {
    const source = String(content || '').replace(/\r\n/g, '\n');
    const lines = source.split('\n');
    const blocks = [];
    let index = 0;
    let key = 0;

    const pushParagraph = (textLines) => {
        if (!textLines.length) return;
        blocks.push(
            <p key={`p-${key++}`} className={classes.mdParagraph}>
                {textLines.map((line, lineIndex) => (
                    <React.Fragment key={lineIndex}>
                        {lineIndex > 0 && <br />}
                        {renderInline(line, classes, `p${key}-${lineIndex}-`)}
                    </React.Fragment>
                ))}
            </p>
        );
    };

    while (index < lines.length) {
        const line = lines[index];

        if (line.trimStart().startsWith('```')) {
            const language = line.trim().slice(3).trim();
            index += 1;
            const codeLines = [];
            while (index < lines.length && !lines[index].trimStart().startsWith('```')) {
                codeLines.push(lines[index]);
                index += 1;
            }
            if (index < lines.length) index += 1; // skip closing fence
            blocks.push(
                <pre key={`pre-${key++}`} className={classes.mdPre} data-language={language || undefined}>
                    <code>{codeLines.join('\n')}</code>
                </pre>
            );
            continue;
        }

        if (isTableStart(lines, index)) {
            const headers = splitTableRow(line);
            index += 2;
            const rows = [];
            while (index < lines.length && lines[index].trim() && lines[index].includes('|')) {
                if (!isTableSeparator(lines[index])) rows.push(splitTableRow(lines[index]));
                index += 1;
            }
            blocks.push(
                <div key={`table-${key++}`} className={classes.mdTableWrap}>
                    <table className={classes.mdTable}>
                        <thead>
                            <tr>
                                {headers.map((cell, cellIndex) => (
                                    <th key={cellIndex}>{renderInline(cell, classes, `th${key}-${cellIndex}-`)}</th>
                                ))}
                            </tr>
                        </thead>
                        {rows.length > 0 && (
                            <tbody>
                                {rows.map((row, rowIndex) => (
                                    <tr key={rowIndex}>
                                        {headers.map((_, cellIndex) => (
                                            <td key={cellIndex}>
                                                {renderInline(row[cellIndex] || '', classes, `td${key}-${rowIndex}-${cellIndex}-`)}
                                            </td>
                                        ))}
                                    </tr>
                                ))}
                            </tbody>
                        )}
                    </table>
                </div>
            );
            continue;
        }

        const headingMatch = line.match(/^(#{1,4})\s+(.+)$/);
        if (headingMatch) {
            const level = Math.min(headingMatch[1].length, 4);
            const Tag = HEADING_TAGS[level - 1];
            blocks.push(
                <Tag key={`h-${key++}`} className={getHeadingClass(classes)}>
                    {renderInline(headingMatch[2], classes, `h${key}-`)}
                </Tag>
            );
            index += 1;
            continue;
        }

        if (/^\s*([-*•])\s+/.test(line)) {
            const items = [];
            while (index < lines.length) {
                const itemMatch = lines[index].match(/^\s*([-*•])\s+(.+)$/);
                if (!itemMatch) break;
                items.push(itemMatch[2]);
                index += 1;
            }
            blocks.push(
                <ul key={`ul-${key++}`} className={classes.mdList}>
                    {items.map((item, itemIndex) => (
                        <li key={itemIndex}>{renderInline(item, classes, `ul${key}-${itemIndex}-`)}</li>
                    ))}
                </ul>
            );
            continue;
        }

        if (/^\s*\d+[.)]\s+/.test(line)) {
            const items = [];
            while (index < lines.length) {
                const itemMatch = lines[index].match(/^\s*\d+[.)]\s+(.+)$/);
                if (!itemMatch) break;
                items.push(itemMatch[1]);
                index += 1;
            }
            blocks.push(
                <ol key={`ol-${key++}`} className={classes.mdList}>
                    {items.map((item, itemIndex) => (
                        <li key={itemIndex}>{renderInline(item, classes, `ol${key}-${itemIndex}-`)}</li>
                    ))}
                </ol>
            );
            continue;
        }

        if (/^\s*>\s?/.test(line)) {
            const quoteLines = [];
            while (index < lines.length) {
                const quoteMatch = lines[index].match(/^\s*>\s?(.*)$/);
                if (!quoteMatch) break;
                quoteLines.push(quoteMatch[1]);
                index += 1;
            }
            blocks.push(
                <blockquote key={`q-${key++}`} className={classes.mdQuote}>
                    {renderInline(quoteLines.join(' '), classes, `q${key}-`)}
                </blockquote>
            );
            continue;
        }

        if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
            blocks.push(<hr key={`hr-${key++}`} className={classes.mdHr} />);
            index += 1;
            continue;
        }

        if (!line.trim()) {
            index += 1;
            continue;
        }

        const paragraphLines = [];
        while (index < lines.length) {
            const nextLine = lines[index];
            if (
                !nextLine.trim() ||
                nextLine.trimStart().startsWith('```') ||
                /^(#{1,4})\s+/.test(nextLine) ||
                isTableStart(lines, index) ||
                /^\s*([-*•])\s+/.test(nextLine) ||
                /^\s*\d+[.)]\s+/.test(nextLine) ||
                /^\s*>\s?/.test(nextLine)
            ) {
                break;
            }
            paragraphLines.push(nextLine);
            index += 1;
        }
        pushParagraph(paragraphLines);
    }

    return <div className={`${classes.mdRoot || ''} ${className}`.trim()}>{blocks}</div>;
};

export default MarkdownMessage;

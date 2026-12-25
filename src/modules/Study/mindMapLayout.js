// Shared mind map layout. The SVG preview and the printable PDF use the
// same boxes, wrapped lines and connector points, so what you see is what
// you print. Pure functions only: easy to test.

export const BRANCH_COLORS = ['#E4572E', '#2D5BD0', '#4C6B7D', '#B8411F', '#2447A6', '#B45309'];

const charsFor = (widthPx, fontSize, factor) => Math.max(8, Math.floor(widthPx / (fontSize * factor)));

export const wrapLines = (text, maxChars, maxLines = 2) => {
    const words = String(text || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
    if (!words.length) return [];
    const lines = [];
    let current = '';
    let truncated = false;

    for (let index = 0; index < words.length; index += 1) {
        let word = words[index];
        while (word.length > maxChars) {
            if (current) {
                lines.push(current);
                current = '';
            }
            if (lines.length >= maxLines) {
                truncated = true;
                break;
            }
            lines.push(word.slice(0, maxChars));
            word = word.slice(maxChars);
        }
        if (truncated) break;
        const candidate = current ? `${current} ${word}` : word;
        if (candidate.length <= maxChars) {
            current = candidate;
            continue;
        }
        lines.push(current);
        current = word;
        if (lines.length >= maxLines) {
            truncated = true;
            current = '';
            break;
        }
    }

    if (current) {
        if (lines.length < maxLines) lines.push(current);
        else truncated = true;
    }
    if (truncated && lines.length) {
        const last = lines[lines.length - 1];
        lines[lines.length - 1] = last.length >= maxChars
            ? `${last.slice(0, Math.max(1, maxChars - 1)).trimEnd()}\u2026`
            : `${last}\u2026`;
    }
    return lines;
};

export const buildMindMapLayout = (map, options = {}) => {
    const width = options.width ?? 1000;
    const pad = options.pad ?? 24;
    const sideWidth = options.sideWidth ?? 272;
    const centerWidth = options.centerWidth ?? 208;
    const titleSize = options.titleSize ?? 16;
    const branchSize = options.branchSize ?? 13;
    const leafSize = options.leafSize ?? 11;
    const minHeight = options.minHeight ?? 600;

    const boxPadX = 15;
    const boxPadY = 13;
    const branchLineH = branchSize * 1.32;
    const leafLineH = leafSize * 1.45;
    const branchGap = 16;
    const leafGap = 5;

    const rawBranches = Array.isArray(map?.branches) ? map.branches : [];
    const columns = { left: [], right: [] };

    rawBranches.forEach((branch, index) => {
        const side = index % 2 === 0 ? 'left' : 'right';
        const labelLines = wrapLines(branch?.label, charsFor(sideWidth - boxPadX * 2 - 6, branchSize, 0.54), 2);
        if (!labelLines.length) return;
        const leaves = (Array.isArray(branch?.children) ? branch.children : [])
            .slice(0, 4)
            .map(child => wrapLines(child, charsFor(sideWidth - boxPadX * 2 - 12, leafSize, 0.53), 2))
            .filter(lines => lines.length > 0);

        let height = boxPadY * 2 + labelLines.length * branchLineH;
        let cursorTop = boxPadY + labelLines.length * branchLineH;
        if (leaves.length) {
            cursorTop += 7;
            height += 7;
        }
        const leafBlocks = leaves.map(lines => {
            const block = { lines, top: cursorTop };
            cursorTop += lines.length * leafLineH + leafGap;
            height += lines.length * leafLineH + leafGap;
            return block;
        });
        if (leaves.length) height -= leafGap;

        columns[side].push({
            side,
            color: BRANCH_COLORS[index % BRANCH_COLORS.length],
            labelLines,
            leafBlocks,
            h: height,
        });
    });

    const columnHeight = (boxes) => boxes.reduce((sum, box) => sum + box.h, 0) + Math.max(0, boxes.length - 1) * branchGap;
    const tallest = Math.max(columnHeight(columns.left), columnHeight(columns.right), minHeight - pad * 2);
    const height = Math.max(minHeight, tallest + pad * 2);

    const centerLines = wrapLines(map?.title || 'Mind map', charsFor(centerWidth - 30, titleSize, 0.56), 3);
    const centerLineH = titleSize * 1.28;
    const centerHeight = 24 * 2 + centerLines.length * centerLineH;
    const center = {
        x: (width - centerWidth) / 2,
        y: (height - centerHeight) / 2,
        w: centerWidth,
        h: centerHeight,
        lines: centerLines,
        top: 24,
        fontSize: titleSize,
        lineHeight: centerLineH,
    };

    const branches = [];
    for (const side of ['left', 'right']) {
        const boxes = columns[side];
        if (!boxes.length) continue;
        const total = columnHeight(boxes);
        let y = Math.max(pad, (height - total) / 2);
        const x = side === 'left' ? pad : width - pad - sideWidth;
        for (const box of boxes) {
            const placed = {
                ...box,
                x,
                y,
                w: sideWidth,
                fontSize: branchSize,
                leafFontSize: leafSize,
                labelTop: boxPadY,
                labelLineHeight: branchLineH,
                leafLineHeight: leafLineH,
                boxPadX,
                connector: side === 'left'
                    ? { x1: center.x, y1: center.y + center.h / 2, x2: x + sideWidth, y2: y + box.h / 2 }
                    : { x1: center.x + center.w, y1: center.y + center.h / 2, x2: x, y2: y + box.h / 2 },
            };
            branches.push(placed);
            y += box.h + branchGap;
        }
    }

    return { width, height, center, branches };
};

export default buildMindMapLayout;

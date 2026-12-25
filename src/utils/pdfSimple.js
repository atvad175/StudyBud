// A tiny PDF writer for printable mind maps. No dependency needed.
// Builds a one-page A4 landscape PDF with vector boxes, lines and text.

const PAGE_W = 841.89;
const PAGE_H = 595.28;
const MARGIN = 26;

const toAscii = (value) => String(value ?? '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u2022/g, '-')
    .replace(/[^\x20-\x7E]/g, '?');

const esc = (value) => toAscii(value).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

const hexToRgb = (hex) => {
    const clean = String(hex || '#16181B').replace('#', '');
    const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean.padEnd(6, '0').slice(0, 6);
    return [
        parseInt(full.slice(0, 2), 16) / 255,
        parseInt(full.slice(2, 4), 16) / 255,
        parseInt(full.slice(4, 6), 16) / 255,
    ];
};

const rgb = (hex) => hexToRgb(hex).map(v => v.toFixed(3)).join(' ');

const num = (value) => Number(value.toFixed(2));

/**
 * Build a printable A4 landscape PDF string from a layout returned by
 * buildMindMapLayout(map, { width, height, ... }).
 */
export const buildMindMapPdfString = (layout) => {
    const scale = Math.min((PAGE_W - MARGIN * 2) / layout.width, (PAGE_H - MARGIN * 2) / layout.height);
    const offsetX = (PAGE_W - layout.width * scale) / 2;
    const offsetY = (PAGE_H - layout.height * scale) / 2;

    const X = (x) => num(offsetX + x * scale);
    const Y = (y) => num(PAGE_H - offsetY - y * scale);

    const ops = [];
    const fillColor = (hex) => ops.push(`${rgb(hex)} rg`);
    const strokeColor = (hex) => ops.push(`${rgb(hex)} RG`);

    const roundedRect = (x, y, w, h, r, fill, stroke, lineWidth = 1) => {
        const left = X(x);
        const right = X(x + w);
        const bottom = Y(y + h);
        const top = Y(y);
        const radius = Math.min(r * scale, (right - left) / 2, (top - bottom) / 2);
        const c = radius * 0.5523;
        fillColor(fill);
        if (stroke) {
            strokeColor(stroke);
            ops.push(`${lineWidth} w`);
        }
        ops.push(
            `${num(left + radius)} ${num(bottom)} m`,
            `${num(right - radius)} ${num(bottom)} l`,
            `${num(right - radius + c)} ${num(bottom)} ${num(right)} ${num(bottom + radius - c)} ${num(right)} ${num(bottom + radius)} c`,
            `${num(right)} ${num(top - radius)} l`,
            `${num(right)} ${num(top - radius + c)} ${num(right - radius + c)} ${num(top)} ${num(right - radius)} ${num(top)} c`,
            `${num(left + radius)} ${num(top)} l`,
            `${num(left + radius - c)} ${num(top)} ${num(left)} ${num(top - radius + c)} ${num(left)} ${num(top - radius)} c`,
            `${num(left)} ${num(bottom + radius)} l`,
            `${num(left)} ${num(bottom + radius - c)} ${num(left + radius - c)} ${num(bottom)} ${num(left + radius)} ${num(bottom)} c`,
            'h',
            stroke ? 'B' : 'f',
        );
    };

    const line = (x1, y1, x2, y2, color, lineWidth = 1.2) => {
        strokeColor(color);
        ops.push(`${lineWidth} w`, `${X(x1)} ${Y(y1)} m`, `${X(x2)} ${Y(y2)} l`, 'S');
    };

    const text = (value, x, baselineTop, size, color, bold = false) => {
        fillColor(color);
        ops.push(
            'BT',
            `/${bold ? 'F2' : 'F1'} ${num(size * scale)} Tf`,
            `1 0 0 1 ${X(x)} ${Y(baselineTop)} Tm`,
            `(${esc(value)}) Tj`,
            'ET',
        );
    };

    // Connectors first, so boxes sit on top.
    layout.branches.forEach(branch => {
        line(branch.connector.x1, branch.connector.y1, branch.connector.x2, branch.connector.y2, branch.color, 1.4);
    });

    // Branch boxes.
    layout.branches.forEach(branch => {
        roundedRect(branch.x, branch.y, branch.w, branch.h, 9, '#FFFFFF', '#E4DFD5', 1);
        roundedRect(branch.x, branch.y + 1, 4, branch.h - 2, 2, branch.color, null);

        const innerX = branch.x + branch.boxPadX + 4;
        branch.labelLines.forEach((textLine, index) => {
            const baseline = branch.y + branch.labelTop + branch.fontSize + index * branch.labelLineHeight - 1;
            text(textLine, innerX, baseline, branch.fontSize, '#16181B', true);
        });

        branch.leafBlocks.forEach(block => {
            block.lines.forEach((textLine, index) => {
                const baseline = branch.y + block.top + branch.leafFontSize + index * branch.leafLineHeight;
                const content = index === 0 ? `- ${textLine}` : `  ${textLine}`;
                text(content, innerX, baseline, branch.leafFontSize, '#4B4F55', false);
            });
        });
    });

    // Center node.
    roundedRect(layout.center.x, layout.center.y, layout.center.w, layout.center.h, 12, '#16181B', null);
    layout.center.lines.forEach((textLine, index) => {
        const textWidth = toAscii(textLine).length * layout.center.fontSize * 0.54 * scale;
        const startX = layout.center.x + (layout.center.w * scale - textWidth) / (2 * scale);
        const baseline = layout.center.y + layout.center.top + layout.center.fontSize + index * layout.center.lineHeight - 1;
        text(textLine, Math.max(layout.center.x + 10, startX), baseline, layout.center.fontSize, '#FFFFFF', true);
    });

    const stream = ops.join('\n');
    const objects = [
        '<< /Type /Catalog /Pages 2 0 R >>',
        '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>`,
        '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
        '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
        `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    ];

    let pdf = '%PDF-1.4\n';
    const offsets = [0];
    objects.forEach((body, index) => {
        offsets.push(pdf.length);
        pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
    });
    const xrefStart = pdf.length;
    pdf += `xref\n0 ${objects.length + 1}\n`;
    pdf += '0000000000 65535 f \n';
    for (let index = 1; index <= objects.length; index += 1) {
        pdf += `${String(offsets[index]).padStart(10, '0')} 00000 n \n`;
    }
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
    return pdf;
};

export const mindMapPdfFileName = (title) => {
    const slug = toAscii(title || 'mind-map')
        .toLocaleLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 48) || 'mind-map';
    return `mind-map-${slug}.pdf`;
};

export const downloadMindMapPdf = (layout, title) => {
    const pdf = buildMindMapPdfString(layout);
    const bytes = new Uint8Array(pdf.length);
    for (let index = 0; index < pdf.length; index += 1) bytes[index] = pdf.charCodeAt(index) & 0xFF;
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = mindMapPdfFileName(title);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
};

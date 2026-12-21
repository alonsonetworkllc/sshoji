type Line = {
    indent: string;
    name: string;
    separator: string;
    value: string;
    suffix: string;
    ending: string;
};

// Like the native reader, only start a comment at an unquoted argument boundary.
function argumentEnd(rest: string) {
    let quote = '';
    let end = 0;

    for (let index = 0; index < rest.length; index++) {
        const char = rest[index];

        if (!quote && (char === ' ' || char === '\t')) continue;

        if (!quote && char === '#' && (index === 0 || index > end)) break;

        const next = rest[index + 1];

        if (char === '\\' && (next === '\\' || next === '"' || next === "'" || (!quote && next === ' '))) {
            index++;
        } else if (char === quote) {
            quote = '';
        } else if (!quote && (char === '"' || char === "'")) {
            quote = char;
        }

        end = index + 1;
    }

    return end;
}

function parseLine(body: string, ending: string): Line {
    const parts = /^([ \t]*)([a-zA-Z0-9]+)([ \t]*=[ \t]*|[ \t]+|$)/.exec(body);

    if (!parts) return { indent: '', name: '', separator: '', value: body, suffix: '', ending };

    const [prefix, indent, name, separator] = parts;
    const rest = body.slice(prefix.length);
    const end = argumentEnd(rest);

    return { indent, name, separator, value: rest.slice(0, end), suffix: rest.slice(end), ending };
}

function body(line: Line) {
    const separator = line.separator || (line.name && line.value ? ' ' : '');
    const gap = line.value && line.suffix.startsWith('#') ? ' ' : '';

    return line.indent + line.name + separator + line.value + gap + line.suffix;
}

export function blockText(lines: Line[], textarea = false) {
    return lines.map((line) => body(line) + (textarea && line.ending ? '\n' : line.ending)).join('');
}

export function readBlock(text: string) {
    return text.split(/(?<=\n)/).map((row) => {
        if (!row.endsWith('\n')) return parseLine(row, '');

        const ending = row.endsWith('\r\n') ? '\r\n' : '\n';

        return parseLine(row.slice(0, -ending.length), ending);
    });
}

// Textareas report LF even for CRLF. Keep the endings of the untouched lines on both sides of an edit.
export function editText(lines: Line[], text: string, newline: string) {
    const rows = text.split(/(?<=\n)/);
    let start = 0;
    let end = rows.length;
    const shift = lines.length - rows.length;
    const matches = (row: string, line: Line) => row === body(line) + (line.ending && '\n');

    while (start < Math.min(rows.length, lines.length) && matches(rows[start], lines[start])) start++;

    while (end > start && end + shift > start && matches(rows[end - 1], lines[end - 1 + shift])) end--;

    return rows.map((row, index) => {
        if (index < start) return lines[index];

        if (index >= end) return lines[index + shift];

        if (!row.endsWith('\n')) return parseLine(row, '');

        const previous = index < end + shift ? lines[index].ending : '';

        return parseLine(row.slice(0, -1), previous || newline);
    });
}

export function insertOption(lines: Line[], name: string, newline: string, after?: number) {
    const index = (after ?? lines.findLastIndex((line) => line.name)) + 1;
    const previous = lines[index - 1];

    const example =
        after === undefined ? lines.find((line) => line.name && line.name.toLowerCase() !== 'host') : previous;

    const indent = example?.indent ?? '    ';
    const ending = previous?.ending ?? newline;
    const next = lines.toSpliced(index, 0, parseLine(`${indent}${name} `, ending));

    if (previous && !ending) next[index - 1] = { ...previous, ending: newline };

    return { lines: next, index };
}

export function appendOptions(lines: Line[], pending: Record<string, string>, newline: string) {
    for (const [name, value] of Object.entries(pending)) {
        if (!value.trim()) continue;

        const next = insertOption(lines, name, newline);

        next.lines[next.index].value = value;
        lines = next.lines;
    }

    return lines;
}

export function removeOption(lines: Line[], index: number) {
    const line = lines[index];
    const comment = line.suffix.trimStart();

    if (comment) return lines.with(index, parseLine(line.indent + comment, line.ending));

    const next = lines.toSpliced(index, 1);

    if (!line.ending && index > 0) next[index - 1] = { ...next[index - 1], ending: '' };

    return next;
}

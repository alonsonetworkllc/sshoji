import type { EditorSession, HostBlock, HostDraft, HostReport } from '@/app/hosts/types';

function draftFrom(block?: HostBlock): HostDraft {
    const draft: HostDraft = {
        alias: block?.aliases.join(' ') ?? '',
        destination: '',
        user: '',
        port: '',
        identities: [],
    };

    for (const { name, value } of block?.settings ?? []) {
        switch (name) {
            case 'HostName':
                draft.destination ||= value;
                break;
            case 'User':
                draft.user ||= value;
                break;
            case 'Port':
                draft.port ||= value;
                break;
            case 'IdentityFile':
                draft.identities.push(value);
                break;
        }
    }

    return draft;
}

export function editorSession(report: HostReport, block?: HostBlock): EditorSession {
    const draft = draftFrom(block);

    const repeated =
        block &&
        report.blocks.some(
            (item) => item !== block && item.file === block.file && item.aliases.join(' ') === draft.alias,
        );

    return {
        revision: report.revision,
        row: block ? report.blocks.indexOf(block) : null,
        source: block ? { file: block.file, line: block.line, repeated: !!repeated } : undefined,
        draft,
    };
}

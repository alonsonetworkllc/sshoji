import type { en } from '@/app/hosts/directives/locales/en';
import { help } from './help-de';

export const de: typeof en = {
    help,
    title: 'Alle Direktiven',
    warning:
        'Änderungen betreffen jeden Host, auf den dieser Block zutrifft. sshoji führt die Befehle in diesen Einstellungen niemals aus, aber SSH kann sie beim Verbinden ausführen.',
    fields: 'Felder',
    source: 'Blocktext',
    block: 'Host-Block',
    scope: 'Bearbeiten Sie genau einen Host-Block. Fügen Sie keine Host- oder Match-Abschnitte hinzu und ändern Sie keine Include-Zeilen.',
    search: 'Direktiven suchen',
    hint: 'Geben Sie einen Wert ein oder betätigen Sie einen Schalter, um die Einstellung für diesen Block festzulegen. Entfernen Sie eine Einstellung, damit sie nicht festgelegt ist.',
    unset: 'Nicht festgelegt',
    yes: 'Ja',
    no: 'Nein',
    configured: 'In diesem Block',
    available: 'Verfügbare Direktiven',
    empty: 'Keine passenden Direktiven. Eigene Optionen können Sie unter „Blocktext“ eingeben.',
    repeat: '{name} wiederholen',
    remove: '{name} entfernen',
    apply: 'Änderungen anwenden',
    applying: 'Änderungen werden geprüft…',
};

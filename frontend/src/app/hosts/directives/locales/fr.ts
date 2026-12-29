import type { en } from '@/app/hosts/directives/locales/en';
import { help } from './help-fr';

export const fr: typeof en = {
    help,
    title: 'Toutes les directives',
    warning:
        'Les modifications concernent tous les hôtes qui correspondent à ce bloc. sshoji n’exécute jamais les commandes de ces paramètres, mais SSH peut les exécuter lorsque vous vous connectez.',
    fields: 'Champs',
    source: 'Texte du bloc',
    block: 'Bloc Host',
    scope: 'Modifiez un seul bloc Host. N’ajoutez pas de section Host ou Match et ne modifiez pas les lignes Include.',
    search: 'Rechercher des directives',
    hint: 'Saisissez une valeur ou actionnez un interrupteur pour définir le paramètre dans ce bloc. Retirez un paramètre pour ne pas le spécifier.',
    unset: 'Non défini',
    yes: 'Oui',
    no: 'Non',
    configured: 'Dans ce bloc',
    available: 'Directives disponibles',
    empty: 'Aucune directive correspondante. Vous pouvez saisir des options personnalisées dans « Texte du bloc ».',
    repeat: 'Répéter {name}',
    remove: 'Retirer {name}',
    apply: 'Appliquer',
    applying: 'Vérification des modifications…',
};

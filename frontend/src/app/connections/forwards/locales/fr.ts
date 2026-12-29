import { apple } from '@/core/platform';
import type { en } from './en';

const computer = apple ? 'Mac' : 'ordinateur';
const thisComputer = apple ? 'ce Mac' : 'cet ordinateur';

export const fr: typeof en = {
    title: 'Redirections de port',
    count: 'Redirections de port actives : {count}',
    sections: {
        favorites: 'Favoris',
        active: 'Aussi actives',
        others: 'Autres',
    },
    noFavorites: 'Marquez une redirection de port d’une étoile pour la garder ici.',
    empty: 'Aucune redirection de port pour le moment. Ajoutez-en une depuis un hôte dans Hôtes.',
    openHost: 'Afficher cet hôte',
    favorite: 'Ajouter la redirection du port {port} aux favoris',
    unfavorite: 'Retirer la redirection du port {port} des favoris',
    add: 'Ajouter une redirection',
    addHint: `Accéder à un port du serveur depuis ${thisComputer}`,
    edit: 'Modifier la redirection du port {port}',
    remove: 'Supprimer la redirection du port {port}',
    removeHint: 'Supprimer cette redirection enregistrée pour qu’un autre hôte puisse utiliser le port',
    toggle: 'Redirection du port {port}',
    start: `Ouvrir ce port sur ${thisComputer}`,
    stop: `Fermer ce port sur ${thisComputer}`,
    states: {
        off: 'Non connectée',
        starting: 'Connexion au serveur…',
        running: `Connectée. Le port est ouvert sur ${thisComputer}.`,
        failed: 'Connexion impossible',
    },
    running: 'Redirection de port active',
    here: `Sur ${thisComputer}`,
    hereOpen: `Sur ${thisComputer}, ouvert aux autres appareils`,
    there: 'Depuis le serveur',
    listenPort: `Port sur ${thisComputer}`,
    targetHost: 'Hôte auquel le serveur se connecte',
    targetHostHelp: `Votre ${computer} ne contacte jamais cet hôte. Utilisez localhost pour le serveur lui-même, ou tout hôte que le serveur peut joindre, comme pg.private.corp.`,
    targetPort: 'Port sur cet hôte',
    openToNetwork: 'Autoriser d’autres appareils à se connecter',
    openToNetworkHelp: `Écoute sur 0.0.0.0 et non sur localhost uniquement : toute personne pouvant joindre ${thisComputer} sur le réseau peut donc utiliser ce port.`,
    label: 'Libellé',
    save: 'Enregistrer la redirection',
    test: 'Tester la redirection du port {port}',
    tests: {
        hint: 'Vérifier si le serveur peut joindre {target}',
        pending: 'Demande au serveur de joindre {target}…',
        success: 'Le serveur peut joindre {target}.',
        refused: '{target} a refusé la connexion. Vérifiez le port et que le service est démarré.',
        unknownName: 'Le serveur ne trouve pas le nom {host}. Vérifiez l’orthographe et le DNS du serveur.',
        noAnswer: '{target} n’a pas répondu au serveur. Un pare-feu bloque peut-être la connexion.',
        forbidden: 'Le serveur n’autorise pas la redirection de port vers {target}.',
        authentication:
            'Le serveur n’a pas accepté votre clé. Si elle a une phrase secrète, ajoutez d’abord la clé à ssh-agent.',
        hostKey:
            'La clé du serveur est inconnue ou a changé. Vérifiez-la avec « Tester la connexion » ou dans votre terminal.',
        unreachable: 'Impossible de joindre le serveur.',
        stale: 'La configuration de l’hôte a changé. Rechargez et réessayez.',
        failed: 'Impossible de tester cette redirection de port.',
    },
    listenPortLimit: 'Saisissez un port entre 1024 et 65535.',
    targetPortLimit: 'Saisissez un port entre 1 et 65535.',
    targetHostInvalid: 'Saisissez un nom d’hôte ou une adresse IP.',
    labelLimit: 'Utilisez 80 caractères au maximum.',
    taken: 'Le port {port} est déjà enregistré pour {alias}.',
    conflict: 'Ce port est déjà enregistré pour un autre hôte.',
    failures: {
        portInUse: `Une autre application sur ${thisComputer} utilise ce port.`,
        authentication:
            'Le serveur n’a pas accepté votre clé. Si elle a une phrase secrète, ajoutez d’abord la clé à ssh-agent.',
        hostKey:
            'La clé du serveur est inconnue ou a changé. Vérifiez-la avec « Tester la connexion » ou dans votre terminal.',
        unreachable: 'Impossible de joindre le serveur.',
        stopped: 'La connexion au serveur a pris fin.',
        failed: 'Impossible de démarrer cette redirection de port.',
    },
};

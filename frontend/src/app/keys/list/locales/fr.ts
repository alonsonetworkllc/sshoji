import type { en } from './en';

export const fr: typeof en = {
    algorithmInfo: 'À propos de l’algorithme et du format sélectionnés',
    assignTitle: 'Attribuer la clé à des hôtes',
    searchHosts: 'Rechercher des hôtes',
    noHosts: 'Aucun hôte admissible trouvé.',
    review: 'Vérifier les modifications',
    interrupted: 'Les hôtes restants ont changé. Sélectionnez-les à nouveau pour continuer.',
    fixPermissions: 'Corriger les permissions',
    fixingPermissions: 'Correction des permissions…',
    fixFailed: 'Impossible de corriger les permissions. Rechargez et réessayez.',
    add: {
        title: 'Ajouter des clés',
        generate: 'Générer une paire de clés…',
        generateInfo: 'Crée une nouvelle clé privée et une clé publique dans ~/.ssh.',
        import: 'Importer des clés privées…',
        importInfo: 'Les copie dans ~/.ssh. Vous pouvez aussi déposer des fichiers sur cette fenêtre.',
        file: 'Afficher une clé stockée ailleurs…',
        fileInfo: 'L’affiche dans la liste jusqu’à ce que vous quittiez l’application. Rien n’est copié.',
        folder: 'Ajouter un dossier de clés…',
        folderInfo: 'Affiche les clés qu’il contient à chaque ouverture de sshoji. Rien n’est copié.',
    },
    folders: {
        title: 'Dossiers',
        add: 'Ajouter un dossier de clés',
        forget: 'Oublier le dossier',
        missing: 'Dossier introuvable : {path}',
        failed: 'Impossible de mettre à jour les dossiers enregistrés. Réessayez.',
    },
    trash: 'Placer dans la corbeille',
    trashTitle: 'Placer cette clé dans la corbeille ?',
    trashManyTitle: 'Placer {count} clés dans la corbeille ?',
    trashManyWarning:
        'Seuls ces fichiers seront déplacés. Si votre seule clé privée en fait partie, vous risquez de perdre l’accès. Vous pouvez les récupérer depuis la corbeille.',
    trashManyFailed: 'Certaines de ces clés sont peut-être déjà dans la corbeille.',
    trashStays: 'Ces clés restent en place, car des hôtes les utilisent :',
    trashReview: 'Vérification de la clé et des attributions…',
    trashWarning:
        'Seul ce fichier sera déplacé. S’il s’agit de votre seule clé privée, vous risquez de perdre l’accès. Vous pouvez le récupérer depuis la corbeille.',
    trashLinked:
        'Retirez d’abord cette clé de ces hôtes. Pour les identités héritées ou par défaut, modifiez les paramètres SSH qui la sélectionnent.',
    trashErrors: {
        busy: 'Une autre modification est en cours d’enregistrement. Attendez qu’elle se termine, puis vérifiez à nouveau la clé.',
        outside:
            'Seuls les fichiers de clé situés directement dans ~/.ssh peuvent être déplacés. Les fichiers de configuration et d’accès SSH sont protégés.',
        assigned: 'Cette clé est attribuée à un hôte. Rechargez Clés pour voir ses attributions.',
        changed: 'La clé ou la configuration a changé. Rechargez Clés et vérifiez-la à nouveau.',
        incomplete:
            'sshoji n’a pas pu vérifier toutes les attributions. Vérifiez les fichiers de configuration ignorés et les chemins d’identité non résolus.',
        unsafe: 'Vérifiez le propriétaire, les permissions et les liens du fichier. Seul un fichier de clé ordinaire vous appartenant peut être déplacé.',
        unavailable: 'Placer des clés dans la corbeille est possible uniquement sous macOS et Linux.',
        failed: 'Impossible de placer cette clé dans la corbeille. Vérifiez votre accès au fichier et à son dossier.',
    },
};

import type { help as englishHelp } from './help-en';

export const help = {
    AddKeysToAgent:
        'Ajoute automatiquement les clés chargées à l’agent SSH. Utilisez confirm ou une durée limite pour restreindre leur utilisation.',
    AddressFamily: 'Choisit la famille d’adresses IP : any, inet pour IPv4 ou inet6 pour IPv6.',
    BatchMode:
        'Désactive les demandes interactives, y compris les mots de passe et la confirmation des clés d’hôte, pour les tâches sans surveillance.',
    BindAddress: 'Sélectionne l’adresse IP source locale de la connexion.',
    BindInterface: 'Sélectionne l’interface réseau locale dont l’adresse sera utilisée pour la connexion.',
    CanonicalDomains:
        'Liste les suffixes de domaine à essayer lorsque la canonicalisation des noms d’hôte est activée.',
    CanonicalizeFallbackLocal:
        'Autorise le résolveur du système à essayer ses règles de recherche si la canonicalisation du nom d’hôte échoue ; avec no, la connexion échoue.',
    CanonicalizeHostname:
        'Résout la destination en nom canonique et réapplique la configuration correspondante. Utilisez always pour inclure les connexions par proxy.',
    CanonicalizeMaxDots: 'Définit le nombre maximal de points dans un nom d’hôte pouvant être canonicalisé.',
    CanonicalizePermittedCNAMEs:
        'Limite les alias DNS pouvant être suivis pendant la canonicalisation, avec des motifs de domaine source:cible.',
    CASignatureAlgorithms:
        'Choisit les algorithmes autorisés pour les signatures des autorités de certification sur les certificats d’hôte.',
    CertificateFile:
        'Indique un fichier de certificat utilisateur pour l’authentification. La clé privée correspondante doit être disponible séparément ; plusieurs entrées sont autorisées.',
    ChannelTimeout:
        'Ferme les types de canaux inactifs après un délai, par exemple session=5m. Fermer un canal n’arrête pas forcément ses processus.',
    CheckHostIP:
        'Vérifie et enregistre aussi l’adresse IP du serveur dans les hôtes connus, pour aider à détecter l’usurpation DNS.',
    Ciphers:
        'Choisit les algorithmes de chiffrement autorisés et leur ordre de préférence. Modifier les valeurs par défaut peut affaiblir la protection ou nuire à la compatibilité.',
    ClearAllForwardings: 'Efface les règles de redirection locales, distantes et dynamiques pour cette connexion.',
    Compression:
        'Compresse le trafic de la connexion. Mélanger du trafic fiable et non fiable sur une connexion compressée peut divulguer des informations.',
    ConnectionAttempts:
        'Définit le nombre de tentatives de connexion avant l’abandon, à raison d’une tentative par seconde.',
    ConnectTimeout: 'Définit le délai maximal, en secondes, de la connexion et de la négociation SSH initiale.',
    ControlMaster:
        'Partage une connexion SSH entre plusieurs sessions au moyen d’un socket de contrôle. Les modes ask demandent une confirmation.',
    ControlPath:
        'Définit le chemin du socket des connexions partagées. Placez-le dans un dossier où les autres utilisateurs ne peuvent pas écrire.',
    ControlPersist:
        'Garde ouverte une connexion maître partagée après la fermeture du client initial, indéfiniment ou pendant une durée d’inactivité comme 10m.',
    DynamicForward:
        'Crée un proxy SOCKS local à travers la connexion SSH, par exemple localhost:1080. Une écoute hors de l’interface de bouclage peut l’exposer à d’autres.',
    EnableEscapeCommandline:
        'Active la ligne de commande du menu d’échappement interactif, normalement ouverte avec ~C.',
    EnableSSHKeysign:
        'Autorise l’utilitaire ssh-keysign pour l’authentification par hôte. N’a d’effet que dans la configuration globale du client.',
    EscapeChar:
        'Définit le caractère d’échappement des sessions interactives. Utilisez none pour désactiver les échappements.',
    ExitOnForwardFailure:
        'Quitte si l’écoute d’une redirection demandée ne peut pas être établie. Ne vérifie pas si la destination finale est joignable.',
    FingerprintHash: 'Choisit la fonction de hachage utilisée pour afficher les empreintes, comme sha256 ou md5.',
    ForkAfterAuthentication:
        'Passe SSH en arrière-plan après l’authentification et avant l’exécution de la commande ; l’entrée standard est redirigée depuis le périphérique null.',
    ForwardAgent:
        'Donne à l’hôte distant accès à votre agent SSH. Un attaquant distant ayant accès au socket pourrait s’authentifier avec votre agent.',
    ForwardX11:
        'Redirige les applications X11 vers votre affichage local. Un hôte distant compromis peut obtenir l’accès à cet affichage.',
    ForwardX11Timeout:
        'Définit pendant combien de secondes accepter de nouvelles connexions X11 non fiables. Saisissez 1200 pour 20 minutes ou 0 pour aucune limite.',
    ForwardX11Trusted:
        'Donne aux clients X11 distants un accès complet à votre affichage local, y compris à des saisies potentiellement sensibles.',
    GatewayPorts:
        'Autorise d’autres hôtes à atteindre les ports redirigés localement en les ouvrant au-delà de l’interface de bouclage. Cela peut exposer des services au réseau.',
    GlobalKnownHostsFile:
        'Choisit les fichiers d’hôtes connus du système utilisés pour vérifier l’identité des serveurs.',
    GSSAPIAuthentication: 'Autorise l’authentification GSSAPI des utilisateurs, par exemple avec Kerberos.',
    GSSAPIDelegateCredentials:
        'Délègue les identifiants GSSAPI au serveur. À activer uniquement pour un serveur de confiance autorisé à les utiliser.',
    HashKnownHosts:
        'Hache les noms d’hôte et les adresses lors de leur ajout aux hôtes connus. Les entrées existantes ne sont pas converties automatiquement.',
    HostbasedAcceptedAlgorithms:
        'Choisit les algorithmes de signature autorisés pour l’authentification des utilisateurs par hôte.',
    HostbasedAuthentication:
        'Autorise l’authentification fondée sur l’identité de l’hôte client et de l’utilisateur local.',
    HostKeyAlgorithms:
        'Choisit les algorithmes de clé d’hôte acceptés pour le serveur et leur ordre de préférence. Modifier les valeurs par défaut peut affaiblir la vérification du serveur.',
    HostKeyAlias:
        'Utilise un autre nom pour rechercher ou enregistrer la clé d’hôte du serveur et pour valider les certificats d’hôte.',
    HostName: 'Définit le nom d’hôte ou l’adresse IP réels de la destination pour cet alias.',
    IdentitiesOnly:
        'Propose uniquement les fichiers d’identité et de certificat configurés, et non toutes les identités offertes par l’agent ou les fournisseurs.',
    IdentityAgent: 'Choisit le socket de l’agent SSH. Utilisez none pour ne pas utiliser d’agent avec cette connexion.',
    IdentityFile:
        'Indique une clé privée à essayer pour l’authentification. Plusieurs entrées ajoutent des identités au lieu de remplacer les précédentes.',
    IgnoreUnknown:
        'Liste les noms ou motifs d’options non reconnues à ignorer. Placez cette directive avant les options que d’anciens clients peuvent ne pas prendre en charge.',
    IPQoS: 'Définit le marquage IP de qualité de service pour le trafic interactif et non interactif.',
    KbdInteractiveAuthentication:
        'Autorise l’authentification interactive au clavier, qui peut demander des mots de passe ou des codes de vérification.',
    KbdInteractiveDevices:
        'Liste les méthodes d’authentification interactive au clavier à demander ; le serveur détermine celles qui sont disponibles.',
    KexAlgorithms:
        'Choisit les algorithmes d’échange de clés autorisés et leur ordre de préférence. Modifier les valeurs par défaut peut affaiblir la protection ou nuire à la compatibilité.',
    KnownHostsCommand:
        'Exécute une commande locale pour fournir des entrées d’hôtes connus supplémentaires. La commande configurée s’exécute sur votre ordinateur.',
    LocalCommand:
        'Exécute une commande shell locale après la connexion lorsque PermitLocalCommand est activé. La commande s’exécute sur votre ordinateur.',
    LocalForward:
        'Redirige un port TCP ou un socket local vers une destination jointe depuis le serveur. Une écoute hors de l’interface de bouclage peut exposer la destination.',
    LogLevel:
        'Définit le niveau de détail des diagnostics SSH, par exemple ERROR, INFO ou DEBUG. Les journaux de débogage peuvent révéler des informations sensibles.',
    LogVerbose:
        'Active la journalisation de débogage détaillée pour les emplacements correspondants du code source. Les journaux peuvent révéler des informations sensibles.',
    MACs: 'Choisit les algorithmes d’authentification des messages et leur ordre de préférence. Modifier les valeurs par défaut peut affaiblir la protection de l’intégrité ou nuire à la compatibilité.',
    NoHostAuthenticationForLocalhost:
        'Ignore l’authentification de la clé d’hôte pour localhost. L’identité du serveur n’est alors plus vérifiée pour ces connexions.',
    NoHostAuthenticationForProxyCommand:
        'Ignore l’authentification de la clé d’hôte pour les connexions ProxyCommand. L’identité du serveur n’est alors plus vérifiée, ce qui est dangereux sur un trajet non fiable.',
    NumberOfPasswordPrompts: 'Définit combien de fois le mot de passe peut être demandé avant que SSH abandonne.',
    ObscureKeystrokeTiming:
        'Réduit les informations temporelles divulguées par les frappes interactives en envoyant le trafic à intervalles réguliers.',
    PasswordAuthentication: 'Autorise l’authentification par mot de passe lorsque le serveur la propose.',
    PermitLocalCommand:
        'Autorise LocalCommand à s’exécuter sur votre ordinateur après la connexion. À activer uniquement pour une configuration de confiance.',
    PermitRemoteOpen:
        'Restreint les destinations accessibles par la redirection SOCKS distante, par exemple host.example:443.',
    PKCS11Provider:
        'Sélectionne une bibliothèque PKCS#11 locale fournissant des clés d’authentification. Charger une bibliothèque exécute son code.',
    Port: 'Définit le port SSH de destination, par exemple 22.',
    PreferredAuthentications:
        'Définit l’ordre dans lequel SSH essaie les méthodes d’authentification de l’utilisateur.',
    ProxyCommand:
        'Exécute une commande locale pour se connecter au serveur. Du code shell est alors exécuté sur votre ordinateur.',
    ProxyJump: 'Se connecte en passant par un ou plusieurs serveurs de rebond SSH avant d’atteindre la destination.',
    ProxyUseFdpass:
        'Attend de ProxyCommand qu’il transmette à SSH le descripteur de fichier d’une connexion ouverte au lieu de relayer lui-même les données.',
    PubkeyAcceptedAlgorithms:
        'Choisit les algorithmes de signature autorisés pour l’authentification des utilisateurs par clé publique.',
    PubkeyAuthentication: 'Autorise l’authentification par clé publique ou par certificat.',
    RefuseConnection: 'S’arrête avant la connexion et affiche le message saisi ici.',
    RekeyLimit:
        'Définit le volume de données et, en option, la durée avant que SSH renégocie les clés de la connexion, par exemple 1G 1h.',
    RemoteCommand:
        'Exécute la commande indiquée sur l’hôte distant après la connexion, avec les permissions du compte distant.',
    RemoteForward:
        'Redirige un port TCP ou un socket distant vers une destination locale, ou crée un proxy SOCKS distant. Les écoutes distantes peuvent exposer des services.',
    RequestTTY: 'Détermine si SSH demande un terminal distant : yes, no, force ou auto.',
    RequiredRSASize:
        'Définit la taille minimale acceptée des clés RSA, en bits. L’augmenter peut entraîner le refus de clés plus anciennes.',
    RevokedHostKeys:
        'Indique un fichier de clés d’hôte révoquées ou une liste de révocation de clés. Les clés de serveur correspondantes sont refusées.',
    SecurityKeyProvider:
        'Choisit la bibliothèque locale utilisée pour communiquer avec les clés de sécurité. Charger une bibliothèque exécute son code.',
    SendEnv:
        'Sélectionne les variables d’environnement locales à envoyer au serveur. Le serveur doit les accepter ; évitez d’envoyer des secrets.',
    ServerAliveCountMax:
        'Définit combien de messages de maintien chiffrés peuvent rester sans réponse du serveur avant la déconnexion.',
    ServerAliveInterval:
        'Définit la durée d’inactivité, en secondes, avant l’envoi d’un message de maintien chiffré au serveur ; zéro désactive ces messages.',
    SessionType:
        'Utilisez default pour un shell ou une commande, subsystem pour un service, ou none pour une redirection sans session distante.',
    SetEnv: 'Définit des variables d’environnement à envoyer au serveur. Le serveur doit les accepter ; évitez d’envoyer des secrets.',
    StdinNull: 'Lit l’entrée standard depuis le périphérique null au lieu du terminal ou du processus appelant.',
    StreamLocalBindMask:
        'Définit le masque de permissions octal du socket Unix local utilisé pour une redirection, par exemple 0177.',
    StreamLocalBindUnlink:
        'Supprime un fichier de socket Unix existant avant de créer l’écoute d’une redirection au même chemin.',
    StrictHostKeyChecking:
        'Détermine la confiance accordée aux clés de serveur. yes refuse les clés inconnues ou modifiées ; accept-new accepte les nouvelles clés, mais refuse les clés modifiées.',
    SyslogFacility: 'Choisit la catégorie syslog (facility) utilisée pour les messages SSH.',
    Tag: 'Attribue à la configuration une étiquette qu’une condition Match tagged ultérieure peut reconnaître.',
    TCPKeepAlive:
        'Utilise des sondes TCP keepalive pour détecter une connexion morte. Ces sondes ne sont pas protégées par le chiffrement SSH.',
    Tunnel: 'Demande la redirection d’un périphérique de tunnel pour le trafic IP. Le trafic réseau peut alors passer par l’hôte distant.',
    TunnelDevice:
        'Choisit le numéro du périphérique de tunnel local et, en option, celui du périphérique distant, par exemple 0:1.',
    UpdateHostKeys:
        'Apprend les clés d’hôte supplémentaires du serveur après l’authentification pour permettre la rotation des clés. La confiance dépend de la clé d’hôte existante vérifiée.',
    UseKeychain:
        'Sous macOS, utilise le trousseau pour stocker et récupérer les phrases secrètes des clés privées lorsque le client SSH d’Apple le permet.',
    User: 'Définit le nom du compte utilisé pour se connecter à l’hôte distant.',
    UserKnownHostsFile:
        'Choisit les fichiers d’hôtes connus de l’utilisateur servant à vérifier l’identité des serveurs.',
    VerifyHostKeyDNS:
        'Compare les clés d’hôte du serveur aux enregistrements DNS SSHFP. Seuls les enregistrements DNS validés de façon sécurisée peuvent être approuvés automatiquement.',
    VersionAddendum: 'Ajoute du texte à la bannière de version du client SSH. Utilisez none pour ne rien ajouter.',
    VisualHostKey:
        'Affiche une représentation visuelle de l’empreinte de la clé d’hôte du serveur à des fins de comparaison.',
    WarnWeakCrypto:
        'Avertit lorsqu’une connexion utilise un échange de clés vulnérable à un futur déchiffrement quantique.',
    XAuthLocation: 'Définit le chemin du programme xauth utilisé pour la redirection X11.',
    Host: 'Applique les paramètres suivants aux hôtes qui correspondent aux motifs, jusqu’au prochain Host ou Match. Un caractère générique ou une ligne partagée peut concerner plusieurs hôtes.',
    Include:
        'Lit des fichiers de configuration supplémentaires à cet endroit, éventuellement avec des motifs de chemin. Les paramètres inclus peuvent concerner plusieurs hôtes.',
    Match: 'Applique les paramètres suivants uniquement lorsque les conditions indiquées sont remplies. Match exec exécute une commande shell locale lorsque SSH l’évalue.',
    Unknown:
        'Paramètre non reconnu ou propre à un fournisseur. Consultez la documentation du client SSH concerné avant de le modifier.',
} satisfies typeof englishHelp;

import type { help as englishHelp } from './help-en';

export const help = {
    AddKeysToAgent:
        'Aggiunge automaticamente all’agente SSH le chiavi caricate. Usa confirm o un limite di tempo per limitarne l’uso.',
    AddressFamily: 'Sceglie la famiglia di indirizzi IP da usare: any, inet per IPv4 o inet6 per IPv6.',
    BatchMode:
        'Disattiva le richieste interattive, comprese le password e la conferma delle chiavi host, per i processi non presidiati.',
    BindAddress: 'Seleziona l’indirizzo IP locale di origine per la connessione.',
    BindInterface: 'Seleziona un’interfaccia di rete locale il cui indirizzo verrà usato per la connessione.',
    CanonicalDomains:
        'Elenca i suffissi di dominio in cui cercare quando è attiva la canonicalizzazione dei nomi host.',
    CanonicalizeFallbackLocal:
        'Consente al resolver di sistema di provare le proprie regole di ricerca se la canonicalizzazione del nome host non riesce; con no la connessione fallisce.',
    CanonicalizeHostname:
        'Risolve la destinazione in un nome canonico e rielabora la configurazione corrispondente. Usa always per includere le connessioni tramite proxy.',
    CanonicalizeMaxDots: 'Imposta il numero massimo di punti che un nome host può avere per essere canonicalizzato.',
    CanonicalizePermittedCNAMEs:
        'Limita gli alias DNS che si possono seguire durante la canonicalizzazione, con pattern di dominio origine:destinazione.',
    CASignatureAlgorithms:
        'Sceglie gli algoritmi consentiti per le firme delle autorità di certificazione sui certificati host.',
    CertificateFile:
        'Specifica un file di certificato utente per l’autenticazione. La chiave privata corrispondente deve essere disponibile separatamente; sono ammesse più voci.',
    ChannelTimeout:
        'Chiude i tipi di canale inattivi dopo un limite di tempo, ad esempio session=5m. La chiusura di un canale potrebbe non terminare i suoi processi.',
    CheckHostIP:
        'Controlla e registra anche l’indirizzo IP del server negli host noti, per aiutare a rilevare lo spoofing DNS.',
    Ciphers:
        'Sceglie i cifrari consentiti e il loro ordine di preferenza. Cambiare i valori predefiniti può indebolire la protezione o compromettere la compatibilità.',
    ClearAllForwardings: 'Annulla le regole di inoltro locali, remote e dinamiche per questa connessione.',
    Compression:
        'Comprime il traffico della connessione. Mescolare traffico attendibile e non attendibile su una connessione compressa può far trapelare informazioni.',
    ConnectionAttempts:
        'Imposta il numero di tentativi di connessione prima di rinunciare, con un tentativo al secondo.',
    ConnectTimeout: 'Imposta il tempo limite, in secondi, per la connessione e l’handshake SSH iniziale.',
    ControlMaster:
        'Condivide una connessione SSH tra più sessioni tramite un socket di controllo. Le modalità ask richiedono una conferma.',
    ControlPath:
        'Imposta il percorso del socket per le connessioni condivise. Collocalo in una directory in cui gli altri utenti non possono scrivere.',
    ControlPersist:
        'Mantiene aperta una connessione principale condivisa dopo l’uscita del client iniziale, a tempo indeterminato o per un periodo di inattività come 10m.',
    DynamicForward:
        'Crea un proxy SOCKS locale attraverso la connessione SSH, ad esempio localhost:1080. L’ascolto su un indirizzo diverso da loopback può esporlo ad altri.',
    EnableEscapeCommandline: 'Attiva la riga di comando del menu di escape interattivo, che di solito si apre con ~C.',
    EnableSSHKeysign:
        'Consente l’uso dell’helper ssh-keysign per l’autenticazione basata sull’host. Ha effetto solo nella configurazione globale del client.',
    EscapeChar:
        'Imposta il carattere di escape per le sessioni interattive; usa none per disattivare le sequenze di escape.',
    ExitOnForwardFailure:
        'Termina se non è possibile mettersi in ascolto per un inoltro richiesto. Non controlla se la destinazione finale è raggiungibile.',
    FingerprintHash: 'Sceglie l’hash usato per mostrare le impronte delle chiavi, ad esempio sha256 o md5.',
    ForkAfterAuthentication:
        'Mette SSH in background dopo l’autenticazione e prima di eseguire il comando; lo standard input viene rediretto dal dispositivo null.',
    ForwardAgent:
        'Inoltra all’host remoto l’accesso al tuo agente SSH. Un aggressore remoto con accesso al socket potrebbe autenticarsi usando il tuo agente.',
    ForwardX11:
        'Inoltra le applicazioni X11 al tuo display locale. Un host remoto compromesso potrebbe ottenere l’accesso a quel display.',
    ForwardX11Timeout:
        'Imposta per quanti secondi accettare nuove connessioni X11 non attendibili. Inserisci 1200 per 20 minuti o 0 per nessun limite di tempo.',
    ForwardX11Trusted:
        'Dà ai client X11 remoti accesso completo al tuo display locale, compreso l’input potenzialmente sensibile.',
    GatewayPorts:
        'Consente ad altri host di raggiungere le porte inoltrate localmente, mettendole in ascolto oltre il loopback. Può esporre servizi alla rete.',
    GlobalKnownHostsFile:
        'Sceglie i file degli host noti a livello di sistema usati per verificare l’identità dei server.',
    GSSAPIAuthentication: 'Consente l’autenticazione utente GSSAPI, ad esempio con Kerberos.',
    GSSAPIDelegateCredentials:
        'Delega le credenziali GSSAPI al server. Attivalo solo per un server che ritieni affidabile per il loro uso.',
    HashKnownHosts:
        'Applica un hash a nomi host e indirizzi quando vengono aggiunti agli host noti. Le voci esistenti non vengono convertite automaticamente.',
    HostbasedAcceptedAlgorithms:
        'Sceglie gli algoritmi di firma consentiti per l’autenticazione utente basata sull’host.',
    HostbasedAuthentication:
        'Consente l’autenticazione tramite l’identità dell’host client e quella dell’utente locale.',
    HostKeyAlgorithms:
        'Sceglie gli algoritmi accettati per la chiave host del server e il loro ordine di preferenza. Cambiare i valori predefiniti può indebolire la verifica del server.',
    HostKeyAlias:
        'Usa un nome diverso per cercare o salvare la chiave host del server e per convalidare i certificati host.',
    HostName: 'Imposta il nome host o l’indirizzo IP effettivo di destinazione per questo alias.',
    IdentitiesOnly:
        'Propone solo i file di identità e di certificato configurati, anziché tutte le identità offerte dall’agente o dai provider.',
    IdentityAgent:
        'Sceglie il socket dell’agente SSH; usa none per disattivare l’uso dell’agente per questa connessione.',
    IdentityFile:
        'Specifica l’identità di una chiave privata da provare per l’autenticazione. Più voci aggiungono identità senza sostituire quelle precedenti.',
    IgnoreUnknown:
        'Elenca i nomi o i pattern di opzioni non riconosciute da ignorare. Inseriscilo prima delle opzioni che i client meno recenti potrebbero non supportare.',
    IPQoS: 'Imposta i contrassegni IP di qualità del servizio per il traffico interattivo e non interattivo.',
    KbdInteractiveAuthentication:
        'Consente l’autenticazione keyboard-interactive, che può richiedere password o codici di verifica.',
    KbdInteractiveDevices:
        'Elenca i metodi di autenticazione keyboard-interactive da richiedere; è il server a stabilire quali sono disponibili.',
    KexAlgorithms:
        'Sceglie gli algoritmi di scambio delle chiavi consentiti e il loro ordine di preferenza. Cambiare i valori predefiniti può indebolire la protezione o compromettere la compatibilità.',
    KnownHostsCommand:
        'Esegue un comando locale che fornisce ulteriori voci di host noti. Il comando configurato viene eseguito sul tuo computer.',
    LocalCommand:
        'Esegue un comando shell locale dopo la connessione quando PermitLocalCommand è attivo. Il comando viene eseguito sul tuo computer.',
    LocalForward:
        'Inoltra una porta TCP o un socket locale verso una destinazione raggiunta dal server. L’ascolto su un indirizzo diverso da loopback può esporre la destinazione.',
    LogLevel:
        'Imposta il livello di dettaglio della diagnostica SSH, ad esempio ERROR, INFO o DEBUG. I log di debug possono rivelare dettagli sensibili.',
    LogVerbose:
        'Attiva log di debug dettagliati per le posizioni corrispondenti nel codice sorgente. I log possono rivelare dettagli sensibili.',
    MACs: 'Sceglie gli algoritmi di autenticazione dei messaggi e il loro ordine di preferenza. Cambiare i valori predefiniti può indebolire la protezione dell’integrità o compromettere la compatibilità.',
    NoHostAuthenticationForLocalhost:
        'Salta l’autenticazione della chiave host per localhost. Per queste connessioni l’identità del server non viene più verificata.',
    NoHostAuthenticationForProxyCommand:
        'Salta l’autenticazione della chiave host per le connessioni ProxyCommand. L’identità del server non viene più verificata: non è sicuro su percorsi non attendibili.',
    NumberOfPasswordPrompts: 'Imposta quante volte può essere richiesta la password prima che SSH rinunci.',
    ObscureKeystrokeTiming:
        'Riduce le informazioni temporali che trapelano dalla digitazione interattiva, inviando il traffico a intervalli regolari.',
    PasswordAuthentication: 'Consente l’autenticazione tramite password quando il server la offre.',
    PermitLocalCommand:
        'Consente a LocalCommand di essere eseguito sul tuo computer dopo la connessione. Attivalo solo per configurazioni attendibili.',
    PermitRemoteOpen: 'Limita le destinazioni accessibili tramite l’inoltro SOCKS remoto, ad esempio host.example:443.',
    PKCS11Provider:
        'Seleziona una libreria PKCS#11 locale che fornisce chiavi per l’autenticazione. Caricare una libreria ne esegue il codice.',
    Port: 'Imposta la porta SSH di destinazione, ad esempio 22.',
    PreferredAuthentications: 'Imposta l’ordine in cui SSH prova i metodi di autenticazione utente.',
    ProxyCommand: 'Esegue un comando locale per connettersi al server. Esegue codice shell sul tuo computer.',
    ProxyJump: 'Si connette attraverso uno o più jump server SSH prima di raggiungere la destinazione.',
    ProxyUseFdpass:
        'Prevede che ProxyCommand restituisca a SSH il descrittore di file di una connessione aperta, anziché inoltrare i dati direttamente.',
    PubkeyAcceptedAlgorithms:
        'Sceglie gli algoritmi di firma consentiti per l’autenticazione utente con chiave pubblica.',
    PubkeyAuthentication: 'Consente l’autenticazione con una chiave pubblica o un certificato.',
    RefuseConnection: 'Si ferma prima della connessione e mostra il messaggio inserito qui.',
    RekeyLimit:
        'Imposta il volume di dati e, facoltativamente, il tempo dopo cui SSH rinegozia le chiavi della connessione, ad esempio 1G 1h.',
    RemoteCommand:
        'Esegue il comando specificato sull’host remoto dopo la connessione, con i permessi dell’account remoto.',
    RemoteForward:
        'Inoltra una porta TCP o un socket remoto verso una destinazione locale, oppure crea un proxy SOCKS remoto. L’ascolto remoto può esporre servizi.',
    RequestTTY: 'Stabilisce se SSH richiede un terminale remoto: yes, no, force o auto.',
    RequiredRSASize:
        'Imposta la dimensione minima accettata per le chiavi RSA, in bit. Aumentarla può far rifiutare le chiavi meno recenti.',
    RevokedHostKeys:
        'Specifica un file di chiavi host revocate o un elenco di revoca delle chiavi. Le chiavi del server corrispondenti vengono rifiutate.',
    SecurityKeyProvider:
        'Sceglie la libreria locale usata per comunicare con le chiavi di sicurezza. Caricare una libreria ne esegue il codice.',
    SendEnv:
        'Seleziona le variabili d’ambiente locali da inviare al server. Il server deve accettarle; evita di inviare dati segreti.',
    ServerAliveCountMax:
        'Imposta quanti messaggi cifrati server-alive senza risposta sono tollerati prima della disconnessione.',
    ServerAliveInterval:
        'Imposta i secondi di inattività prima dell’invio di un messaggio cifrato server-alive; zero lo disattiva.',
    SessionType:
        'Usa default per una shell o un comando, subsystem per un servizio o none per l’inoltro senza una sessione remota.',
    SetEnv: 'Imposta variabili d’ambiente da inviare al server. Il server deve accettarle; evita di inviare dati segreti.',
    StdinNull: 'Legge lo standard input dal dispositivo null anziché dal terminale o dal processo chiamante.',
    StreamLocalBindMask:
        'Imposta la maschera ottale dei permessi per un socket di inoltro locale di dominio Unix, ad esempio 0177.',
    StreamLocalBindUnlink:
        'Rimuove un file socket di dominio Unix esistente prima di mettersi in ascolto per un inoltro sullo stesso percorso.',
    StrictHostKeyChecking:
        'Stabilisce quali chiavi dei server considerare attendibili. yes rifiuta le chiavi sconosciute o cambiate; accept-new accetta quelle nuove ma rifiuta quelle cambiate.',
    SyslogFacility: 'Sceglie la facility di syslog usata per i messaggi SSH.',
    Tag: 'Assegna alla configurazione un tag a cui può corrispondere una successiva condizione Match tagged.',
    TCPKeepAlive:
        'Usa pacchetti TCP keepalive per rilevare una connessione interrotta. Questi pacchetti non sono protetti dalla cifratura SSH.',
    Tunnel: 'Richiede l’inoltro di un dispositivo tunnel per il traffico IP. Può instradare il traffico di rete attraverso l’host remoto.',
    TunnelDevice:
        'Sceglie il numero del dispositivo tunnel locale e, facoltativamente, di quello remoto, ad esempio 0:1.',
    UpdateHostKeys:
        'Apprende altre chiavi host del server dopo l’autenticazione, per supportarne la rotazione. L’attendibilità dipende dalla chiave host esistente già verificata.',
    UseKeychain:
        'Su macOS, usa il Portachiavi per salvare e recuperare le passphrase delle chiavi private, se il client SSH di Apple lo supporta.',
    User: 'Imposta il nome dell’account usato per accedere all’host remoto.',
    UserKnownHostsFile: 'Sceglie i file degli host noti dell’utente usati per verificare l’identità dei server.',
    VerifyHostKeyDNS:
        'Confronta le chiavi host dei server con i record DNS SSHFP. Solo i record DNS convalidati in modo sicuro possono essere ritenuti attendibili automaticamente.',
    VersionAddendum: 'Aggiunge testo al banner di versione del client SSH; usa none per non aggiungere nulla.',
    VisualHostKey: 'Mostra una rappresentazione visiva dell’impronta della chiave host del server, per il confronto.',
    WarnWeakCrypto:
        'Avvisa quando una connessione usa uno scambio di chiavi vulnerabile a una futura decifratura quantistica.',
    XAuthLocation: 'Imposta il percorso del programma xauth usato per l’inoltro X11.',
    Host: 'Applica le impostazioni che seguono agli host corrispondenti ai pattern, fino al successivo Host o Match. Un carattere jolly o una riga condivisa può riguardare più host.',
    Include:
        'Legge altri file di configurazione in questo punto, anche tramite pattern di percorso. Le impostazioni incluse possono riguardare più host.',
    Match: 'Applica le impostazioni che seguono solo quando le condizioni specificate sono soddisfatte. Match exec esegue un comando shell locale quando SSH lo valuta.',
    Unknown:
        'Un’impostazione non riconosciuta o specifica di un fornitore. Consulta la documentazione del client SSH in questione prima di cambiarla.',
} satisfies typeof englishHelp;

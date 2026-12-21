import type { help as englishHelp } from './help-en';

export const help = {
    AddKeysToAgent:
        'Añade automáticamente al agente SSH las claves cargadas. Usa confirm o un límite de tiempo para restringir su uso.',
    AddressFamily: 'Elige la familia de direcciones IP: any, inet para IPv4 o inet6 para IPv6.',
    BatchMode:
        'Desactiva los avisos interactivos, incluidas las contraseñas y la confirmación de claves de host, para tareas desatendidas.',
    BindAddress: 'Selecciona la dirección IP local de origen de la conexión.',
    BindInterface: 'Selecciona la interfaz de red local cuya dirección se usará para la conexión.',
    CanonicalDomains: 'Enumera los sufijos de dominio que se consultan al canonicalizar el nombre del host.',
    CanonicalizeFallbackLocal:
        'Permite que el sistema intente resolver el nombre si falla la canonicalización. El valor «no» cancela la conexión en ese caso.',
    CanonicalizeHostname:
        'Resuelve el destino a un nombre canónico y vuelve a procesar la configuración aplicable. Usa always para incluir conexiones mediante proxy.',
    CanonicalizeMaxDots: 'Define el número máximo de puntos que puede tener un nombre para ser canonicalizado.',
    CanonicalizePermittedCNAMEs:
        'Limita los alias DNS que se pueden seguir al canonicalizar mediante patrones de dominio origen:destino.',
    CASignatureAlgorithms:
        'Elige los algoritmos permitidos para las firmas de autoridades certificadoras en certificados de host.',
    CertificateFile:
        'Indica un archivo de certificado de usuario para la autenticación. Su clave privada correspondiente debe estar disponible por separado; admite varias entradas.',
    ChannelTimeout:
        'Cierra tipos de canal inactivos tras un plazo, por ejemplo session=5m. Cerrar un canal puede no detener sus procesos.',
    CheckHostIP:
        'Comprueba y registra también la dirección IP del servidor en hosts conocidos para ayudar a detectar suplantaciones DNS.',
    Ciphers:
        'Elige los cifrados permitidos y su orden de preferencia. Cambiar los valores predeterminados puede debilitar la protección o impedir la conexión.',
    ClearAllForwardings: 'Elimina las reglas de reenvío local, remoto y dinámico de esta conexión.',
    Compression:
        'Comprime el tráfico de la conexión. Mezclar tráfico confiable y no confiable en una conexión comprimida puede filtrar información.',
    ConnectionAttempts: 'Define los intentos de conexión antes de abandonar, a razón de uno por segundo.',
    ConnectTimeout: 'Define en segundos el tiempo límite de conexión y del intercambio inicial SSH.',
    ControlMaster:
        'Comparte una conexión SSH entre varias sesiones mediante un socket de control. Los modos ask requieren confirmación.',
    ControlPath:
        'Define la ruta del socket para conexiones compartidas. Ubícalo en un directorio donde otros usuarios no puedan escribir.',
    ControlPersist:
        'Mantiene abierta la conexión maestra compartida tras salir el cliente inicial, indefinidamente o por un tiempo de inactividad como 10m.',
    DynamicForward:
        'Crea un proxy SOCKS local a través de SSH, por ejemplo localhost:1080. Escuchar fuera de loopback puede exponerlo a terceros.',
    EnableEscapeCommandline:
        'Activa la línea de comandos del menú de escape interactivo, al que normalmente se accede con ~C.',
    EnableSSHKeysign:
        'Permite usar ssh-keysign para autenticación basada en host. Solo tiene efecto en la configuración global del cliente.',
    EscapeChar: 'Define el carácter de escape para sesiones interactivas, o usa none para desactivarlo.',
    ExitOnForwardFailure:
        'Sale si no se puede establecer un puerto o socket de escucha solicitado. No comprueba si el destino final es accesible.',
    FingerprintHash: 'Elige el hash usado para mostrar huellas de claves, por ejemplo sha256 o md5.',
    ForkAfterAuthentication:
        'Pasa SSH a segundo plano después de autenticarse y antes de ejecutar el comando; la entrada estándar se redirige desde el dispositivo nulo.',
    ForwardAgent:
        'Reenvía el acceso a tu agente SSH al host remoto. Un atacante remoto con acceso al socket podría autenticarse mediante tu agente.',
    ForwardX11: 'Reenvía aplicaciones X11 a tu pantalla local. Un host remoto comprometido podría acceder a ella.',
    ForwardX11Timeout:
        'Define cuántos segundos se aceptan nuevas conexiones X11 no confiables. Escribe 1200 para 20 minutos o 0 para no limitar el tiempo.',
    ForwardX11Trusted:
        'Da a los clientes X11 remotos acceso completo a la pantalla local, incluidas posibles entradas sensibles.',
    GatewayPorts:
        'Permite que otros hosts accedan a puertos reenviados localmente al escuchar fuera de loopback. Esto puede exponer servicios a la red.',
    GlobalKnownHostsFile:
        'Elige los archivos globales de hosts conocidos usados para verificar la identidad de los servidores.',
    GSSAPIAuthentication: 'Permite la autenticación de usuario mediante GSSAPI, por ejemplo con Kerberos.',
    GSSAPIDelegateCredentials:
        'Delega credenciales GSSAPI al servidor. Actívalo solo para un servidor en el que confíes para usarlas.',
    HashKnownHosts:
        'Aplica un hash a nombres y direcciones al añadirlos a hosts conocidos. Las entradas existentes no se convierten automáticamente.',
    HostbasedAcceptedAlgorithms:
        'Elige los algoritmos de firma permitidos para autenticación de usuario basada en host.',
    HostbasedAuthentication: 'Permite autenticarse mediante la identidad del host cliente y del usuario local.',
    HostKeyAlgorithms:
        'Elige los algoritmos de clave de host aceptados y su orden de preferencia. Cambiar los valores predeterminados puede debilitar la verificación del servidor.',
    HostKeyAlias: 'Usa otro nombre para buscar o guardar la clave de host del servidor y validar certificados de host.',
    HostName: 'Define el nombre de host o la dirección IP de destino real para este alias.',
    IdentitiesOnly:
        'Ofrece solo los archivos de identidad y certificados configurados, en lugar de todas las identidades del agente o los proveedores.',
    IdentityAgent: 'Elige el socket del agente SSH, o none para desactivar su uso en esta conexión.',
    IdentityFile:
        'Indica una identidad de clave privada para la autenticación. Varias entradas añaden identidades en vez de sustituir las anteriores.',
    IgnoreUnknown:
        'Enumera nombres o patrones de opciones desconocidas que se deben ignorar. Colócalo antes de opciones que clientes antiguos quizá no admitan.',
    IPQoS: 'Define las marcas de calidad de servicio IP para el tráfico interactivo y no interactivo.',
    KbdInteractiveAuthentication:
        'Permite la autenticación interactiva por teclado, que puede pedir contraseñas o códigos de verificación.',
    KbdInteractiveDevices:
        'Enumera los métodos de autenticación interactiva por teclado que se solicitarán; el servidor determina cuáles están disponibles.',
    KexAlgorithms:
        'Elige los algoritmos de intercambio de claves permitidos y su orden de preferencia. Cambiar los valores predeterminados puede debilitar la protección o impedir la conexión.',
    KnownHostsCommand:
        'Ejecuta un comando local para obtener entradas adicionales de hosts conocidos. El comando configurado se ejecuta en tu equipo.',
    LocalCommand:
        'Ejecuta un comando local de shell tras la conexión si PermitLocalCommand está activado. El comando se ejecuta en tu equipo.',
    LocalForward:
        'Reenvía un puerto TCP o socket local a un destino accesible desde el servidor. Escuchar fuera de loopback puede exponer el destino.',
    LogLevel:
        'Define el nivel de detalle de los mensajes de SSH, por ejemplo ERROR, INFO o DEBUG. Los registros de depuración pueden revelar datos sensibles.',
    LogVerbose:
        'Activa el registro detallado de depuración para ubicaciones de código coincidentes. Los registros pueden revelar datos sensibles.',
    MACs: 'Elige los algoritmos de autenticación de mensajes y su orden de preferencia. Cambiar los valores predeterminados puede debilitar la integridad o impedir la conexión.',
    NoHostAuthenticationForLocalhost:
        'Omite la autenticación de la clave de host para localhost. Esto elimina la verificación de identidad del servidor en esas conexiones.',
    NoHostAuthenticationForProxyCommand:
        'Omite la autenticación de la clave de host en conexiones con ProxyCommand. Esto elimina la verificación de identidad del servidor y es inseguro en rutas no confiables.',
    NumberOfPasswordPrompts: 'Define cuántas solicitudes de contraseña se permiten antes de abandonar.',
    ObscureKeystrokeTiming:
        'Reduce la información temporal que revelan las pulsaciones interactivas enviando tráfico a intervalos regulares.',
    PasswordAuthentication: 'Permite la autenticación por contraseña cuando el servidor la ofrece.',
    PermitLocalCommand:
        'Permite que LocalCommand se ejecute en tu equipo después de conectar. Actívalo solo para configuraciones confiables.',
    PermitRemoteOpen: 'Restringe los destinos accesibles mediante reenvío SOCKS remoto, por ejemplo host.example:443.',
    PKCS11Provider:
        'Selecciona una biblioteca PKCS#11 local que proporciona claves para autenticación. Cargar una biblioteca ejecuta su código.',
    Port: 'Define el puerto SSH de destino, por ejemplo 22.',
    PreferredAuthentications: 'Define el orden en que SSH prueba los métodos de autenticación de usuario.',
    ProxyCommand: 'Ejecuta un comando local para conectar con el servidor. Esto ejecuta código de shell en tu equipo.',
    ProxyJump: 'Conecta a través de uno o varios hosts de salto SSH antes de llegar al destino.',
    ProxyUseFdpass:
        'Espera que ProxyCommand entregue a SSH un descriptor de conexión abierto en vez de reenviar los datos por sí mismo.',
    PubkeyAcceptedAlgorithms:
        'Elige los algoritmos de firma permitidos para autenticación de usuario por clave pública.',
    PubkeyAuthentication: 'Permite autenticarse mediante una clave pública o un certificado.',
    RefuseConnection: 'Detiene la conexión antes de iniciarla y muestra el mensaje que escribas aquí.',
    RekeyLimit:
        'Define el volumen de datos y el tiempo opcional antes de renegociar las claves de conexión, por ejemplo 1G 1h.',
    RemoteCommand:
        'Ejecuta el comando indicado en el host remoto después de conectar. Se ejecuta con los permisos de la cuenta remota.',
    RemoteForward:
        'Reenvía un puerto TCP o socket remoto a un destino local, o crea un proxy SOCKS remoto. Los puertos remotos pueden exponer servicios.',
    RequestTTY: 'Controla si SSH solicita un terminal remoto: yes, no, force o auto.',
    RequiredRSASize:
        'Define el tamaño mínimo aceptado de claves RSA en bits. Aumentarlo puede rechazar claves antiguas.',
    RevokedHostKeys:
        'Indica un archivo de claves de host revocadas o una lista de revocación. Las claves de servidor coincidentes se rechazan.',
    SecurityKeyProvider:
        'Elige la biblioteca local que se comunica con las llaves de seguridad. Cargar una biblioteca ejecuta su código.',
    SendEnv:
        'Selecciona variables del entorno local para enviar al servidor. El servidor debe aceptarlas; evita enviar secretos.',
    ServerAliveCountMax:
        'Define cuántos mensajes cifrados de comprobación del servidor pueden quedar sin respuesta antes de desconectar.',
    ServerAliveInterval:
        'Define los segundos de inactividad antes de enviar un mensaje cifrado de comprobación del servidor; cero lo desactiva.',
    SessionType:
        'Usa default para una terminal o comando, subsystem para un servicio o none para reenviar puertos sin abrir una sesión.',
    SetEnv: 'Define variables de entorno para enviar al servidor. El servidor debe aceptarlas; evita enviar secretos.',
    StdinNull: 'Lee la entrada estándar del dispositivo nulo en lugar del terminal o proceso que invoca SSH.',
    StreamLocalBindMask: 'Define la máscara octal de permisos para un socket local de reenvío Unix, por ejemplo 0177.',
    StreamLocalBindUnlink:
        'Elimina un archivo de socket Unix existente antes de crear un socket de escucha de reenvío en la misma ruta.',
    StrictHostKeyChecking:
        'Controla la confianza en las claves del servidor. yes rechaza claves desconocidas o cambiadas; accept-new acepta claves nuevas, pero rechaza las cambiadas.',
    SyslogFacility: 'Elige la categoría de syslog usada para los mensajes de SSH.',
    Tag: 'Asigna una etiqueta de configuración que puede coincidir con una condición posterior Match tagged.',
    TCPKeepAlive:
        'Usa sondas TCP keepalive para detectar conexiones caídas. Estas sondas no están protegidas por el cifrado SSH.',
    Tunnel: 'Solicita el reenvío de un dispositivo de túnel para tráfico IP. Esto puede dirigir tráfico de red a través del host remoto.',
    TunnelDevice: 'Elige los números de dispositivo de túnel local y, opcionalmente, remoto, por ejemplo 0:1.',
    UpdateHostKeys:
        'Aprende claves de host adicionales después de la autenticación para facilitar la rotación. La confianza depende de la clave existente verificada.',
    UseKeychain:
        'En macOS, usa el llavero para guardar y recuperar frases de contraseña de claves privadas cuando el cliente SSH de Apple lo admite.',
    User: 'Define la cuenta usada para iniciar sesión en el host remoto.',
    UserKnownHostsFile:
        'Elige los archivos de hosts conocidos del usuario usados para verificar la identidad de los servidores.',
    VerifyHostKeyDNS:
        'Comprueba las claves de host del servidor con registros DNS SSHFP. Solo se puede confiar automáticamente en registros DNS validados de forma segura.',
    VersionAddendum: 'Añade texto al identificador de versión del cliente SSH, o usa none para no añadirlo.',
    VisualHostKey: 'Muestra una representación visual de la huella de la clave de host para compararla.',
    WarnWeakCrypto:
        'Advierte cuando la conexión usa un intercambio de claves vulnerable a futuros descifrados cuánticos.',
    XAuthLocation: 'Define la ruta al programa xauth usado para el reenvío X11.',
    Host: 'Aplica las opciones siguientes a los patrones de host coincidentes hasta el próximo Host o Match. Un comodín o una línea compartida puede afectar a varios hosts.',
    Include:
        'Lee archivos de configuración adicionales en este punto, opcionalmente con patrones de ruta. Las opciones incluidas pueden afectar a varios hosts.',
    Match: 'Aplica las opciones siguientes solo si se cumplen las condiciones indicadas. Match exec ejecuta un comando local de shell cuando SSH lo evalúa.',
    Unknown:
        'Una opción no reconocida o específica de un proveedor. Consulta la documentación del cliente SSH correspondiente antes de cambiarla.',
} satisfies typeof englishHelp;

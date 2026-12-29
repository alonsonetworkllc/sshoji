import type { help as englishHelp } from './help-en';

export const help = {
    AddKeysToAgent:
        'Adiciona automaticamente ao agente SSH as chaves carregadas. Use confirm ou um limite de tempo para restringir o uso delas.',
    AddressFamily: 'Escolhe a família de endereços IP: any, inet para IPv4 ou inet6 para IPv6.',
    BatchMode:
        'Desativa perguntas interativas, incluindo senhas e confirmação de chaves de host, para tarefas sem supervisão.',
    BindAddress: 'Seleciona o endereço IP local de origem da conexão.',
    BindInterface: 'Seleciona a interface de rede local cujo endereço será usado na conexão.',
    CanonicalDomains: 'Lista os sufixos de domínio a pesquisar quando a canonicalização de nomes de host está ativada.',
    CanonicalizeFallbackLocal:
        'Permite que o resolvedor do sistema tente suas regras de busca se a canonicalização do nome de host falhar; com no, a conexão falha.',
    CanonicalizeHostname:
        'Resolve o destino para um nome canônico e processa de novo a configuração correspondente. Use always para incluir conexões via proxy.',
    CanonicalizeMaxDots: 'Define o número máximo de pontos que um nome de host pode ter para ser canonicalizado.',
    CanonicalizePermittedCNAMEs:
        'Limita quais aliases de DNS podem ser seguidos durante a canonicalização, com padrões de domínio origem:destino.',
    CASignatureAlgorithms:
        'Escolhe os algoritmos permitidos nas assinaturas de autoridades certificadoras em certificados de host.',
    CertificateFile:
        'Especifica um arquivo de certificado de usuário para autenticação. A chave privada correspondente deve estar disponível separadamente; é possível ter várias entradas.',
    ChannelTimeout:
        'Fecha tipos de canal inativos após um limite de tempo, por exemplo session=5m. Fechar um canal pode não encerrar os processos dele.',
    CheckHostIP:
        'Também verifica e registra o endereço IP do servidor nos hosts conhecidos para ajudar a detectar falsificação de DNS.',
    Ciphers:
        'Escolhe as cifras de criptografia permitidas e a ordem de preferência. Mudar os valores padrão pode enfraquecer a proteção ou causar incompatibilidades.',
    ClearAllForwardings: 'Limpa as regras de redirecionamento local, remoto e dinâmico desta conexão.',
    Compression:
        'Comprime o tráfego da conexão. Misturar tráfego confiável e não confiável em uma conexão comprimida pode vazar informações.',
    ConnectionAttempts: 'Define o número de tentativas de conexão antes de desistir, com uma tentativa por segundo.',
    ConnectTimeout: 'Define, em segundos, o tempo limite da conexão e do handshake SSH inicial.',
    ControlMaster:
        'Compartilha uma conexão SSH entre várias sessões por meio de um socket de controle. Os modos ask exigem confirmação.',
    ControlPath:
        'Define o caminho do socket das conexões compartilhadas. Coloque-o em um diretório em que outros usuários não possam gravar.',
    ControlPersist:
        'Mantém aberta uma conexão mestre compartilhada depois que o cliente inicial sai, indefinidamente ou por um período de inatividade, como 10m.',
    DynamicForward:
        'Cria um proxy SOCKS local pela conexão SSH, por exemplo localhost:1080. Usar um endereço que não seja de loopback pode expô-lo a outras pessoas.',
    EnableEscapeCommandline: 'Ativa a linha de comando do menu de escape interativo, normalmente acessada com ~C.',
    EnableSSHKeysign:
        'Permite o utilitário ssh-keysign na autenticação baseada em host. Só tem efeito na configuração global do cliente.',
    EscapeChar: 'Define o caractere de escape das sessões interativas; use none para desativar os escapes.',
    ExitOnForwardFailure:
        'Encerra se não for possível abrir a escuta de um redirecionamento solicitado. Não verifica se o destino final está acessível.',
    FingerprintHash: 'Escolhe o hash usado para mostrar as impressões digitais das chaves, como sha256 ou md5.',
    ForkAfterAuthentication:
        'Coloca o SSH em segundo plano após a autenticação e antes de executar o comando; a entrada padrão é redirecionada do dispositivo nulo.',
    ForwardAgent:
        'Encaminha ao host remoto o acesso ao seu agente SSH. Um invasor remoto com acesso ao socket poderia se autenticar usando seu agente.',
    ForwardX11:
        'Encaminha aplicativos X11 para sua tela local. Um host remoto comprometido pode obter acesso a essa tela.',
    ForwardX11Timeout:
        'Define por quantos segundos aceitar novas conexões X11 não confiáveis. Digite 1200 para 20 minutos ou 0 para não ter limite de tempo.',
    ForwardX11Trusted:
        'Dá aos clientes X11 remotos acesso total à sua tela local, incluindo dados digitados que podem ser sensíveis.',
    GatewayPorts:
        'Permite que outros hosts acessem as portas redirecionadas localmente, associando-as a endereços além do loopback. Isso pode expor serviços à rede.',
    GlobalKnownHostsFile:
        'Escolhe os arquivos de hosts conhecidos de todo o sistema usados para verificar a identidade dos servidores.',
    GSSAPIAuthentication: 'Permite a autenticação de usuário por GSSAPI, como a do Kerberos.',
    GSSAPIDelegateCredentials:
        'Delega credenciais GSSAPI ao servidor. Ative apenas para um servidor que você confia que pode usá-las.',
    HashKnownHosts:
        'Aplica hash aos nomes e endereços ao adicioná-los aos hosts conhecidos. As entradas existentes não são convertidas automaticamente.',
    HostbasedAcceptedAlgorithms:
        'Escolhe os algoritmos de assinatura permitidos na autenticação de usuário baseada em host.',
    HostbasedAuthentication: 'Permite a autenticação com a identidade do host cliente e a do usuário local.',
    HostKeyAlgorithms:
        'Escolhe os algoritmos de chave de host aceitos do servidor e a ordem de preferência. Mudar os valores padrão pode enfraquecer a verificação do servidor.',
    HostKeyAlias:
        'Usa um nome diferente ao procurar ou salvar a chave de host do servidor e ao validar certificados de host.',
    HostName: 'Define o nome de host ou endereço IP real do destino deste alias.',
    IdentitiesOnly:
        'Oferece apenas os arquivos de identidade e certificado configurados, e não todas as identidades oferecidas pelo agente ou pelos provedores.',
    IdentityAgent: 'Escolhe o socket do agente SSH; use none para desativar o agente nesta conexão.',
    IdentityFile:
        'Especifica uma chave privada a tentar na autenticação. Várias entradas adicionam identidades em vez de substituir as anteriores.',
    IgnoreUnknown:
        'Lista nomes ou padrões de opções não reconhecidas a ignorar. Coloque esta diretiva antes das opções que clientes mais antigos podem não aceitar.',
    IPQoS: 'Define as marcações de qualidade de serviço IP para tráfego interativo e não interativo.',
    KbdInteractiveAuthentication:
        'Permite a autenticação interativa por teclado, que pode pedir senhas ou códigos de verificação.',
    KbdInteractiveDevices:
        'Lista os métodos de autenticação interativa por teclado a solicitar; o servidor determina quais estão disponíveis.',
    KexAlgorithms:
        'Escolhe os algoritmos de troca de chaves permitidos e a ordem de preferência. Mudar os valores padrão pode enfraquecer a proteção ou causar incompatibilidades.',
    KnownHostsCommand:
        'Executa um comando local para fornecer entradas adicionais de hosts conhecidos. O comando configurado é executado no seu computador.',
    LocalCommand:
        'Executa um comando de shell local após a conexão quando PermitLocalCommand está ativado. O comando é executado no seu computador.',
    LocalForward:
        'Redireciona uma porta TCP ou um socket local para um destino acessado a partir do servidor. Uma escuta fora do loopback pode expor o destino.',
    LogLevel:
        'Define o nível de detalhe do diagnóstico do SSH, por exemplo ERROR, INFO ou DEBUG. Logs de depuração podem revelar detalhes sensíveis.',
    LogVerbose:
        'Ativa logs de depuração detalhados para os locais correspondentes do código-fonte. Os logs podem revelar detalhes sensíveis.',
    MACs: 'Escolhe os algoritmos de autenticação de mensagens e a ordem de preferência. Mudar os valores padrão pode enfraquecer a proteção da integridade ou causar incompatibilidades.',
    NoHostAuthenticationForLocalhost:
        'Ignora a autenticação da chave de host para localhost. Isso remove a verificação da identidade do servidor nessas conexões.',
    NoHostAuthenticationForProxyCommand:
        'Ignora a autenticação da chave de host em conexões com ProxyCommand. Isso remove a verificação da identidade do servidor e não é seguro em caminhos não confiáveis.',
    NumberOfPasswordPrompts: 'Define quantas vezes a senha pode ser pedida antes que o SSH desista.',
    ObscureKeystrokeTiming:
        'Reduz as informações de tempo vazadas pela digitação interativa enviando tráfego em intervalos regulares.',
    PasswordAuthentication: 'Permite a autenticação por senha quando o servidor a oferece.',
    PermitLocalCommand:
        'Permite que LocalCommand seja executado no seu computador após a conexão. Ative apenas para configurações confiáveis.',
    PermitRemoteOpen:
        'Restringe os destinos acessíveis pelo redirecionamento SOCKS remoto, por exemplo host.example:443.',
    PKCS11Provider:
        'Seleciona uma biblioteca PKCS#11 local que fornece chaves para autenticação. Carregar uma biblioteca executa o código dela.',
    Port: 'Define a porta SSH de destino, por exemplo 22.',
    PreferredAuthentications: 'Define a ordem em que o SSH tenta os métodos de autenticação do usuário.',
    ProxyCommand:
        'Executa um comando local para se conectar ao servidor. Isso executa código de shell no seu computador.',
    ProxyJump: 'Conecta por um ou mais servidores de salto SSH antes de chegar ao destino.',
    ProxyUseFdpass:
        'Espera que ProxyCommand devolva ao SSH um descritor de arquivo de conexão aberto, em vez de encaminhar os dados ele mesmo.',
    PubkeyAcceptedAlgorithms:
        'Escolhe os algoritmos de assinatura permitidos na autenticação de usuário por chave pública.',
    PubkeyAuthentication: 'Permite a autenticação com uma chave pública ou um certificado.',
    RefuseConnection: 'Para antes de conectar e mostra a mensagem que você digitar aqui.',
    RekeyLimit:
        'Define o volume de dados e, opcionalmente, o tempo até o SSH renegociar as chaves da conexão, por exemplo 1G 1h.',
    RemoteCommand:
        'Executa o comando especificado no host remoto após a conexão. Ele é executado com as permissões da conta remota.',
    RemoteForward:
        'Redireciona uma porta TCP ou um socket remoto para um destino local, ou cria um proxy SOCKS remoto. Escutas remotas podem expor serviços.',
    RequestTTY: 'Controla se o SSH solicita um terminal remoto: yes, no, force ou auto.',
    RequiredRSASize:
        'Define o tamanho mínimo, em bits, das chaves RSA aceitas. Aumentá-lo pode rejeitar chaves mais antigas.',
    RevokedHostKeys:
        'Especifica um arquivo de chaves de host revogadas ou uma lista de revogação de chaves. As chaves de servidor correspondentes são rejeitadas.',
    SecurityKeyProvider:
        'Escolhe a biblioteca local usada para se comunicar com chaves de segurança. Carregar uma biblioteca executa o código dela.',
    SendEnv:
        'Seleciona variáveis de ambiente locais a enviar ao servidor. O servidor precisa aceitá-las; evite enviar segredos.',
    ServerAliveCountMax:
        'Define quantas mensagens criptografadas de atividade sem resposta do servidor são toleradas antes de desconectar.',
    ServerAliveInterval:
        'Define o intervalo de inatividade, em segundos, antes de enviar uma mensagem criptografada para verificar se o servidor responde; zero desativa.',
    SessionType:
        'Use default para um shell ou comando, subsystem para um serviço ou none para redirecionamento sem sessão remota.',
    SetEnv: 'Define variáveis de ambiente a enviar ao servidor. O servidor precisa aceitá-las; evite enviar segredos.',
    StdinNull: 'Lê a entrada padrão do dispositivo nulo, e não do terminal ou do processo que fez a chamada.',
    StreamLocalBindMask:
        'Define a máscara de permissões octal de um socket local de domínio Unix usado em redirecionamento, por exemplo 0177.',
    StreamLocalBindUnlink:
        'Remove um arquivo de socket de domínio Unix existente antes de criar uma escuta de redirecionamento no mesmo caminho.',
    StrictHostKeyChecking:
        'Controla a confiança nas chaves dos servidores. yes rejeita chaves desconhecidas ou alteradas; accept-new aceita chaves novas, mas rejeita as alteradas.',
    SyslogFacility: 'Escolhe a categoria (facility) do syslog usada nas mensagens do SSH.',
    Tag: 'Atribui uma etiqueta de configuração que uma condição Match tagged posterior pode verificar.',
    TCPKeepAlive:
        'Usa sondagens keepalive do TCP para detectar uma conexão interrompida. Essas sondagens não são protegidas pela criptografia do SSH.',
    Tunnel: 'Solicita o encaminhamento de tráfego IP por um dispositivo de túnel. Isso pode rotear tráfego de rede pelo host remoto.',
    TunnelDevice: 'Escolhe os números do dispositivo de túnel local e, opcionalmente, do remoto, por exemplo 0:1.',
    UpdateHostKeys:
        'Aprende chaves de host adicionais do servidor após a autenticação para permitir a rotação de chaves. A confiança depende da chave de host existente já verificada.',
    UseKeychain:
        'No macOS, usa as Chaves (Keychain) para armazenar e recuperar frases secretas de chaves privadas quando o cliente SSH da Apple oferece suporte.',
    User: 'Define o nome da conta usada para entrar no host remoto.',
    UserKnownHostsFile:
        'Escolhe os arquivos de hosts conhecidos do usuário usados para verificar a identidade dos servidores.',
    VerifyHostKeyDNS:
        'Compara as chaves de host do servidor com registros DNS SSHFP. Só registros DNS validados com segurança podem ser considerados confiáveis automaticamente.',
    VersionAddendum: 'Adiciona texto ao banner de versão do cliente SSH; use none para não adicionar nada.',
    VisualHostKey: 'Mostra uma representação visual da impressão digital da chave de host do servidor para comparação.',
    WarnWeakCrypto:
        'Avisa quando uma conexão usa uma troca de chaves vulnerável à futura descriptografia por computadores quânticos.',
    XAuthLocation: 'Define o caminho do programa xauth usado no encaminhamento X11.',
    Host: 'Aplica as configurações seguintes aos hosts que correspondem aos padrões, até o próximo Host ou Match. Um curinga ou uma linha compartilhada pode afetar vários hosts.',
    Include:
        'Lê arquivos de configuração adicionais neste ponto, opcionalmente com padrões de caminho. As configurações incluídas podem afetar vários hosts.',
    Match: 'Aplica as configurações seguintes apenas quando as condições especificadas são atendidas. Match exec executa um comando de shell local quando o SSH o avalia.',
    Unknown:
        'Uma configuração não reconhecida ou específica de um fornecedor. Consulte a documentação do cliente SSH em questão antes de alterá-la.',
} satisfies typeof englishHelp;

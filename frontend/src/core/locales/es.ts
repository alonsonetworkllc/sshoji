import type { Strings } from '@/core/locales/en';

export const es: Strings = {
    app: {
        name: 'SSHUI',
        workspace: 'Espacio de trabajo',
        preview: 'Vista previa',
        privacy: 'Esta vista previa no lee ni modifica tus archivos SSH.',
        reference: 'Referencia rápida',
    },
    hosts: {
        title: 'Equipos',
        summary: 'Un alias SSH reúne el destino, el usuario y la clave bajo un solo nombre.',
        alias: 'Alias o patrón que selecciona un bloque de configuración.',
        destination: 'Dirección del equipo de destino.',
        user: 'Cuenta en el equipo remoto.',
        identity: 'Ruta de un archivo de identidad. Un equipo puede indicar más de uno.',
    },
    keys: {
        title: 'Claves',
        summary: 'SSH usa una clave privada en tu computadora y una clave pública en el equipo remoto.',
        private: 'Nombre habitual de una clave privada. No compartas este archivo.',
        public: 'Clave pública del par. Compártela con quien administra el servidor.',
        pem: 'Extensión habitual de las claves descargadas de AWS.',
        outside: 'Una identidad también puede apuntar a una clave fuera de la carpeta SSH.',
    },
};

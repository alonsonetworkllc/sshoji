import { apple } from '@/core/platform';
import type { en } from './en';

const computer = apple ? 'Mac' : 'ordenador';

export const es: typeof en = {
    title: 'Reenvíos de puertos',
    count: 'Reenvíos de puertos en uso: {count}',
    sections: {
        favorites: 'Favoritos',
        active: 'También en uso',
        others: 'Otros',
    },
    noFavorites: 'Marca un reenvío con la estrella para tenerlo aquí.',
    empty: 'Aún no hay reenvíos de puertos. Añade uno desde un host en Hosts.',
    openHost: 'Mostrar este host',
    favorite: 'Añadir el reenvío del puerto {port} a favoritos',
    unfavorite: 'Quitar el reenvío del puerto {port} de favoritos',
    add: 'Añadir reenvío de puerto',
    addHint: `Acceder a un puerto del servidor desde este ${computer}`,
    edit: 'Editar reenvío del puerto {port}',
    remove: 'Quitar reenvío del puerto {port}',
    removeHint: 'Eliminar este reenvío guardado para que otro host pueda usar el puerto',
    toggle: 'Reenvío del puerto {port}',
    start: `Abrir este puerto en este ${computer}`,
    stop: `Cerrar este puerto en este ${computer}`,
    states: {
        off: 'Sin conexión',
        starting: 'Conectando con el servidor…',
        running: `Conectado. El puerto está abierto en este ${computer}.`,
        failed: 'No se pudo conectar',
    },
    running: 'Reenvío de puerto activo',
    here: `En este ${computer}`,
    hereOpen: `En este ${computer}, abierto a otros dispositivos`,
    there: 'Desde el servidor',
    listenPort: `Puerto en este ${computer}`,
    targetHost: 'Host al que se conecta el servidor',
    targetHostHelp: `Tu ${computer} nunca contacta con este host. Usa localhost para el propio servidor, o cualquier host al que el servidor pueda acceder, como pg.private.corp.`,
    targetPort: 'Puerto en ese host',
    openToNetwork: 'Permitir que otros dispositivos se conecten',
    openToNetworkHelp: `Escucha en 0.0.0.0 y no solo en localhost, así que cualquiera que pueda acceder a este ${computer} por la red puede usar este puerto.`,
    label: 'Etiqueta',
    save: 'Guardar reenvío',
    test: 'Probar reenvío del puerto {port}',
    tests: {
        hint: 'Comprobar si el servidor puede acceder a {target}',
        pending: 'Pidiendo al servidor que acceda a {target}…',
        success: 'El servidor puede acceder a {target}.',
        refused: '{target} rechazó la conexión. Comprueba el puerto y que el servicio esté en marcha.',
        unknownName: 'El servidor no encuentra el nombre {host}. Comprueba cómo está escrito y el DNS del servidor.',
        noAnswer: '{target} no respondió al servidor. Puede que un cortafuegos lo bloquee.',
        forbidden: 'El servidor no permite reenviar puertos a {target}.',
        authentication:
            'El servidor no aceptó tu clave. Si la clave tiene frase de contraseña, añádela primero a ssh-agent.',
        hostKey:
            'La clave del servidor es desconocida o ha cambiado. Compruébala con Probar conexión o en tu terminal.',
        unreachable: 'No se pudo conectar con el servidor.',
        stale: 'La configuración del host cambió. Vuelve a cargarla e inténtalo de nuevo.',
        failed: 'No se pudo probar este reenvío.',
    },
    listenPortLimit: 'Escribe un puerto entre 1024 y 65535.',
    targetPortLimit: 'Escribe un puerto entre 1 y 65535.',
    targetHostInvalid: 'Escribe un nombre de host o una dirección IP.',
    labelLimit: 'Usa hasta 80 caracteres.',
    taken: 'El puerto {port} ya está guardado en {alias}.',
    conflict: 'Este puerto ya está guardado en otro host.',
    failures: {
        portInUse: `Otra aplicación de este ${computer} está usando este puerto.`,
        authentication:
            'El servidor no aceptó tu clave. Si la clave tiene frase de contraseña, añádela primero a ssh-agent.',
        hostKey:
            'La clave del servidor es desconocida o ha cambiado. Compruébala con Probar conexión o en tu terminal.',
        unreachable: 'No se pudo conectar con el servidor.',
        stopped: 'La conexión con el servidor terminó.',
        failed: 'No se pudo iniciar este reenvío.',
    },
};

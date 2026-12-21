import type { en } from '@/app/hosts/directives/locales/en';
import { help } from './help-es';

export const es: typeof en = {
    help,
    title: 'Todas las directivas',
    warning:
        'Los cambios afectan a todos los hosts que coincidan con este bloque. SSHUI nunca ejecuta comandos, pero SSH puede ejecutarlos al conectar.',
    fields: 'Campos',
    source: 'Texto del bloque',
    block: 'Bloque Host',
    scope: 'Edita un solo bloque Host. No añadas secciones Host ni Match ni cambies las líneas Include.',
    search: 'Buscar directivas',
    hint: 'Escribe un valor o usa el interruptor para definir la opción en este bloque. Elimínala para dejarla sin definir.',
    unset: 'Sin definir',
    yes: 'Sí',
    no: 'No',
    configured: 'En este bloque',
    available: 'Directivas disponibles',
    empty: 'No hay directivas que coincidan. Puedes añadir opciones personalizadas en Texto del bloque.',
    repeat: 'Repetir {name}',
    remove: 'Quitar {name}',
    apply: 'Aplicar cambios',
    applying: 'Comprobando cambios…',
    cancel: 'Cancelar',
};

import type { en } from './en';

export const es: typeof en = {
    algorithmInfo: 'Acerca del algoritmo y formato seleccionados',
    assignTitle: 'Asignar clave a hosts',
    selected: 'Seleccionados',
    searchHosts: 'Buscar hosts',
    noHosts: 'No se encontraron hosts disponibles.',
    cancel: 'Cancelar',
    review: 'Revisar cambios',
    interrupted: 'Los hosts restantes cambiaron. Selecciónalos de nuevo para continuar.',
    fixPermissions: 'Corregir permisos',
    fixingPermissions: 'Corrigiendo permisos…',
    fixFailed: 'No se pudieron corregir los permisos. Recarga e inténtalo de nuevo.',
    importInfo: 'Acerca de la importación de claves',
    trash: 'Mover a la Papelera',
    trashTitle: '¿Mover esta clave a la Papelera?',
    trashReview: 'Verificando la clave y sus asignaciones…',
    trashWarning:
        'Solo se moverá este archivo. Si es tu única clave privada, podrías perder el acceso. Puedes recuperarlo de la Papelera.',
    trashLinked:
        'Desvincula primero estos hosts. Para claves heredadas o predeterminadas, cambia los ajustes SSH que las seleccionan.',
    trashErrors: {
        busy: 'Se está guardando otro cambio. Espera a que termine y vuelve a revisar la clave.',
        outside:
            'Solo se pueden mover claves directamente en ~/.ssh. Los archivos de configuración y acceso están protegidos.',
        assigned: 'Esta clave está asignada a un host. Recarga Claves para ver sus asignaciones.',
        changed: 'La clave o la configuración cambió. Recarga Claves y revisa de nuevo.',
        incomplete:
            'No se pudieron comprobar todas las asignaciones. Revisa los archivos omitidos y las rutas de identidad sin resolver.',
        unsafe: 'Revisa los permisos y enlaces. Solo puedes mover archivos de clave normales que te pertenezcan.',
        unavailable: 'Mover claves a la Papelera solo está disponible en macOS.',
        failed: 'macOS no pudo mover la clave a la Papelera. Revisa el acceso al archivo y a su carpeta.',
    },
};

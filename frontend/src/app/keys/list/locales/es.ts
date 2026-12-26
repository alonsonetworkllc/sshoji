import type { en } from './en';

export const es: typeof en = {
    algorithmInfo: 'Acerca del algoritmo y formato seleccionados',
    assignTitle: 'Asignar clave a hosts',
    searchHosts: 'Buscar hosts',
    noHosts: 'No se encontraron hosts disponibles.',
    review: 'Revisar cambios',
    interrupted: 'Los hosts restantes cambiaron. Selecciónalos de nuevo para continuar.',
    fixPermissions: 'Corregir permisos',
    fixingPermissions: 'Corrigiendo permisos…',
    fixFailed: 'No se pudieron corregir los permisos. Recarga e inténtalo de nuevo.',
    add: {
        title: 'Agregar claves',
        generate: 'Generar un par de claves…',
        generateInfo: 'Crea una clave privada y una pública en ~/.ssh.',
        import: 'Importar claves privadas…',
        importInfo: 'Las copia a ~/.ssh. También puedes soltar archivos en esta ventana.',
        file: 'Mostrar una clave guardada en otro lugar…',
        fileInfo: 'Aparece en la lista hasta que cierres la aplicación. No se copia nada.',
        folder: 'Agregar una carpeta de claves…',
        folderInfo: 'Sus claves aparecen cada vez que abres sshoji. No se copia nada.',
    },
    folders: {
        title: 'Carpetas',
        add: 'Agregar una carpeta de claves',
        forget: 'Olvidar carpeta',
        missing: 'No se encontró la carpeta: {path}',
        failed: 'No se pudieron actualizar las carpetas guardadas. Inténtalo de nuevo.',
    },
    trash: 'Mover a la Papelera',
    trashTitle: '¿Mover esta clave a la Papelera?',
    trashManyTitle: '¿Mover {count} claves a la Papelera?',
    trashManyWarning:
        'Solo se moverán estos archivos. Si tu única clave privada es uno de ellos, podrías perder el acceso. Puedes recuperarlos de la Papelera.',
    trashManyFailed: 'Es posible que algunas de estas claves ya estén en la Papelera.',
    trashStays: 'Estas claves se quedan, porque hay hosts que las usan:',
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
        unavailable: 'Mover claves a la Papelera solo está disponible en macOS y Linux.',
        failed: 'No se pudo mover la clave a la Papelera. Revisa el acceso al archivo y a su carpeta.',
    },
};

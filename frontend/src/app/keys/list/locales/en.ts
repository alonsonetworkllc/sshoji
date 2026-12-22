export const en = {
    algorithmInfo: 'About the selected algorithm and format',
    assignTitle: 'Assign key to hosts',
    selected: 'Selected',
    searchHosts: 'Search hosts',
    noHosts: 'No eligible hosts found.',
    cancel: 'Cancel',
    review: 'Review changes',
    interrupted: 'The remaining hosts changed. Select them again to continue.',
    fixPermissions: 'Fix permissions',
    fixingPermissions: 'Fixing permissions…',
    fixFailed: 'Could not fix permissions. Reload and try again.',
    importInfo: 'About importing keys',
    trash: 'Move to Trash',
    trashTitle: 'Move this key to Trash?',
    trashReview: 'Checking key and assignments…',
    trashWarning:
        'Only this file will move. If it’s your only private key, you may lose access. You can put it back from Trash.',
    trashLinked:
        'Detach this key from these hosts first. For inherited or default identities, change the SSH settings that select it.',
    trashErrors: {
        busy: 'Another change is being saved. Wait for it to finish, then review the key again.',
        outside: 'Only key files directly in ~/.ssh can be moved. SSH configuration and access files are protected.',
        assigned: 'This key is assigned to a host. Reload Keys to see its assignments.',
        changed: 'The key or configuration changed. Reload Keys and review it again.',
        incomplete:
            'SSHUI could not verify all assignments. Check skipped configuration files and unresolved identity paths.',
        unsafe: 'Check file ownership, permissions and links. Only a regular key file owned by you can be moved.',
        unavailable: 'Moving keys to Trash is available on macOS only.',
        failed: 'macOS could not move this key to Trash. Check your access to the file and its folder.',
    },
};

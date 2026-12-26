import { help } from './help-en';

export const en = {
    help,
    title: 'All directives',
    warning:
        'Changes affect every host that matches this block. sshoji never runs the commands in these settings, but SSH may run them when you connect.',
    fields: 'Fields',
    source: 'Block text',
    block: 'Host block',
    scope: 'Edit one Host block. Do not add Host or Match sections or change Include lines.',
    search: 'Search directives',
    hint: 'Enter a value or flip a switch to set it for this block. Remove a setting to leave it unspecified.',
    unset: 'Not set',
    yes: 'Yes',
    no: 'No',
    configured: 'In this block',
    available: 'Available directives',
    empty: 'No matching directives. You can enter custom options in Block text.',
    repeat: 'Repeat {name}',
    remove: 'Remove {name}',
    apply: 'Apply changes',
    applying: 'Checking changes…',
};

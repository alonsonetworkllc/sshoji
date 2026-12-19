export const en = {
    app: {
        name: 'SSHUI',
        workspace: 'Workspace',
        preview: 'Preview',
        privacy: 'This preview does not read or change your SSH files.',
        reference: 'Quick reference',
    },
    hosts: {
        title: 'Hosts',
        summary: 'An SSH alias brings a destination, login and key together under one name.',
        alias: 'Alias or pattern that selects a block of settings.',
        destination: 'Address of the machine to connect to.',
        user: 'Account on the remote machine.',
        identity: 'Path to an identity file. A host can specify more than one.',
    },
    keys: {
        title: 'Keys',
        summary: 'SSH uses a private key on your computer and a public key on the remote machine.',
        private: 'A common private key filename. Keep this file private.',
        public: 'The public half of the pair. Share this with the server administrator.',
        pem: 'A file extension often used for keys downloaded from AWS.',
        outside: 'An identity can also point to a key outside the SSH folder.',
    },
};

export type Strings = typeof en;

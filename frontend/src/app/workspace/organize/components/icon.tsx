import { Cloud, Database, Globe, Laptop, Network, Server, Shield, Terminal } from 'lucide-react';

const icons = {
    server: Server,
    database: Database,
    cloud: Cloud,
    laptop: Laptop,
    network: Network,
    globe: Globe,
    shield: Shield,
    terminal: Terminal,
};

export const choices: (keyof typeof icons | '')[] = [
    '',
    'server',
    'database',
    'cloud',
    'laptop',
    'network',
    'globe',
    'shield',
    'terminal',
];

function known(name: string): name is keyof typeof icons {
    return Object.hasOwn(icons, name);
}

export function MachineIcon({ name }: { name: string }) {
    if (!known(name)) return null;

    const Icon = icons[name];

    return <Icon aria-hidden="true" />;
}

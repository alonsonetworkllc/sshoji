import type { Group } from './types';

/** Groups that accept this kind of item. */
export function groupsFor(kind: 'host' | 'key', groups: Group[] = []) {
    return groups.filter((group) => (kind === 'host' ? group.hosts : group.keys) !== false);
}

/** Whether an item shows under the active filter: a group id, `ungrouped`, or nothing for all. */
export function inGroup(active: string | undefined, memberships: string[], groups: { has: (id: string) => boolean }) {
    if (!active) return true;

    if (active === 'ungrouped') return !memberships.some((id) => groups.has(id));

    return groups.has(active) && memberships.includes(active);
}

export function toggled(items: string[], item: string) {
    return items.includes(item) ? items.filter((value) => value !== item) : [...items, item];
}

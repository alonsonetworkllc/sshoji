import type { Group, ItemKind, Machine, OrganizedItem, Workspace } from './types';

/** Groups that accept this kind of item. */
export function groupsFor(kind: ItemKind, groups: Group[] = []) {
    return groups.filter((group) => (kind === 'host' ? group.hosts : group.keys) !== false);
}

/** The items that can join groups, and the machines behind them. A host needs a machine for that. */
export function organizable(
    kind: ItemKind,
    items: OrganizedItem[],
    workspace: Workspace | null | undefined,
): { owned: OrganizedItem[]; machines: Machine[] } {
    if (!workspace) return { owned: [], machines: [] };

    if (kind === 'key') return { owned: items, machines: [] };

    const ids = new Set(items.map(({ id }) => id));
    const machines = new Map(workspace.machines.filter(({ id }) => ids.has(id)).map((item) => [item.id, item]));

    return {
        owned: items.filter(({ id }) => machines.has(id)),
        // Two blocks can declare the same alias, which is one machine.
        machines: [...new Set(items.flatMap(({ id }) => machines.get(id) ?? []))],
    };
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

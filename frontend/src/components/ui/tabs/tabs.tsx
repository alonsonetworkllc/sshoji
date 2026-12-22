import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs';
import { LayoutGroup } from 'motion/react';
import * as m from 'motion/react-m';
import { useId, type ReactNode } from 'react';
import { fadeIn } from '@/core/motion';
import './style.scss';

interface Section {
    value: string;
    label: string;
    icon: ReactNode;
    content: ReactNode;
    navigation?: ReactNode;
    keepMounted?: boolean;
}

interface Props {
    sidebarToggle: ReactNode;
    collapsed: boolean;
    footer?: ReactNode;
    label: string;
    sections: [Section, ...Section[]];
    active: string;
    onSelect: (section: string) => void;
}

export function SidebarTabs({ sidebarToggle, collapsed, label, sections, footer, active, onSelect }: Props) {
    const group = useId();

    return (
        <Tabs
            className="tabs"
            value={active}
            onValueChange={(value) => {
                if (value) onSelect(value);
            }}
            orientation="vertical"
        >
            <div className="window-controls" data-tauri-drag-region="">
                {sidebarToggle}
            </div>
            <aside hidden={collapsed}>
                <LayoutGroup id={group}>
                    <TabsList aria-label={label}>
                        {sections.map(({ value, icon, label }) => (
                            <TabsTab value={value} key={value}>
                                {({ selected }) => (
                                    <>
                                        {selected && <m.span className="indicator" layoutId="selection" />}
                                        {icon}
                                        {label}
                                    </>
                                )}
                            </TabsTab>
                        ))}
                    </TabsList>
                </LayoutGroup>
                {sections.find((section) => section.value === active)?.navigation}
                {footer}
            </aside>
            {sections.map(({ value, content, keepMounted }) => (
                <TabsPanel key={value} value={value} keepMounted={keepMounted}>
                    <m.div initial={false} animate={active === value ? fadeIn.animate : fadeIn.initial}>
                        {content}
                    </m.div>
                </TabsPanel>
            ))}
        </Tabs>
    );
}

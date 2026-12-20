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
    keepMounted?: boolean;
}

interface Props {
    brand: ReactNode;
    label: string;
    sections: [Section, ...Section[]];
}

export function SidebarTabs({ brand, label, sections }: Props) {
    const group = useId();

    return (
        <Tabs className="tabs" defaultValue={sections[0].value} orientation="vertical">
            <aside>
                {brand}
                <div className="label">{label}</div>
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
            </aside>
            {sections.map(({ value, content, keepMounted }) => (
                <TabsPanel key={value} value={value} keepMounted={keepMounted}>
                    <m.div {...fadeIn}>{content}</m.div>
                </TabsPanel>
            ))}
        </Tabs>
    );
}

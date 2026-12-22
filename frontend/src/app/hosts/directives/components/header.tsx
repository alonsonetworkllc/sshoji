import { DialogDescription, DialogTitle } from '@ui-sdk/react/dialog';
import { TabsList, TabsTab } from '@ui-sdk/react/tabs';
import { CodeXml, SlidersHorizontal, TriangleAlert } from 'lucide-react';
import { LayoutGroup } from 'motion/react';
import * as m from 'motion/react-m';
import { useId } from 'react';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';

export function DirectiveHeader() {
    const { t } = useLocalize();
    const group = useId();

    return (
        <header>
            <DialogTitle>{t('directives.title')}</DialogTitle>
            <LayoutGroup id={group}>
                <TabsList className="segments" aria-label={t('directives.title')}>
                    <TabsTab value="fields" render={<m.button {...press} />}>
                        {({ selected }) => (
                            <>
                                {selected && <m.span className="indicator" layoutId="selection" />}
                                <SlidersHorizontal aria-hidden="true" />
                                {t('directives.fields')}
                            </>
                        )}
                    </TabsTab>
                    <TabsTab value="source" render={<m.button {...press} />}>
                        {({ selected }) => (
                            <>
                                {selected && <m.span className="indicator" layoutId="selection" />}
                                <CodeXml aria-hidden="true" />
                                {t('directives.source')}
                            </>
                        )}
                    </TabsTab>
                </TabsList>
            </LayoutGroup>
            <DialogDescription>
                <TriangleAlert aria-hidden="true" />
                {t('directives.warning')}
            </DialogDescription>
        </header>
    );
}

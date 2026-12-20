import { Field, FieldDescription, FieldLabel } from '@ui-sdk/react/field';
import { TabsPanel } from '@ui-sdk/react/tabs';
import { Textarea } from '@ui-sdk/react/textarea';
import * as m from 'motion/react-m';
import { blockText } from '@/app/hosts/directives/block';
import type { useDirectives } from '@/app/hosts/directives/use-directives';
import { fadeIn } from '@/core/motion';
import { useLocalize } from '@/core/providers';

type Props = Pick<ReturnType<typeof useDirectives>, 'form' | 'edit'>;

export function DirectiveSource({ form, edit }: Props) {
    const { t } = useLocalize();

    return (
        <TabsPanel value="source">
            <m.div className="source" {...fadeIn}>
                <form.AppField name="lines">
                    {(field) => (
                        <Field className="field">
                            <FieldLabel>{t('directives.block')}</FieldLabel>
                            <Textarea
                                dir="ltr"
                                value={blockText(field.state.value, true)}
                                onValueChange={edit}
                                onBlur={field.handleBlur}
                                autoComplete="off"
                                autoCapitalize="off"
                                spellCheck={false}
                                wrap="off"
                            />
                            <FieldDescription>{t('directives.scope')}</FieldDescription>
                        </Field>
                    )}
                </form.AppField>
            </m.div>
        </TabsPanel>
    );
}

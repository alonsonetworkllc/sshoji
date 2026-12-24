import { composeProviders, createLocalizeContext, type ProviderProps } from '@logosdx/react';
import { domMax, LazyMotion, MotionConfig } from 'motion/react';
import { HintProvider } from '@/components/ui/tooltip/provider';
import { locale } from '@/core/locales';
import { snap } from '@/core/motion';
import { ShortcutProvider } from '@/core/shortcuts';

export const [LocaleProvider, useLocalize] = createLocalizeContext(locale);

function MotionProvider({ children }: ProviderProps) {
    return (
        <LazyMotion features={domMax} strict>
            <MotionConfig reducedMotion="user" transition={snap}>
                {children}
            </MotionConfig>
        </LazyMotion>
    );
}

export const Providers = composeProviders(MotionProvider, LocaleProvider, ShortcutProvider, HintProvider);

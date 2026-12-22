import { useContext, type ReactElement } from 'react';
import { TooltipTrigger } from '@ui-sdk/react/tooltip';
import { HintContext } from './context';

export function Hint({ text, children }: { text: string; children: ReactElement }) {
    const controller = useContext(HintContext);

    if (!controller) throw new Error('Hint requires HintProvider');

    return <TooltipTrigger controller={controller} payload={text} render={children} />;
}

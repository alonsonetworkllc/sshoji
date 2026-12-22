import { useState, type PropsWithChildren } from 'react';
import { createTooltipController, Tooltip, TooltipContent } from '@ui-sdk/react/tooltip';
import { HintContext } from './context';
import './style.scss';

export function HintProvider({ children }: PropsWithChildren) {
    const [controller] = useState(() => createTooltipController<string>());

    return (
        <HintContext.Provider value={controller}>
            <Tooltip controller={controller} type="description" delay={350} container={document.body}>
                <TooltipContent<string> className="hint" side="bottom" sideOffset={6}>
                    {({ payload }) => payload}
                </TooltipContent>
            </Tooltip>
            {children}
        </HintContext.Provider>
    );
}

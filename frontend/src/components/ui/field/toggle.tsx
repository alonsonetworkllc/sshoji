import { Switch, SwitchThumb } from '@ui-sdk/react/switch';
import type { ComponentProps } from 'react';
import './toggle.scss';

export function Toggle(props: ComponentProps<typeof Switch>) {
    return (
        <Switch {...props} className="toggle">
            <SwitchThumb />
        </Switch>
    );
}

import { Popover, PopoverContent, PopoverTrigger } from '@ui-sdk/react/popover';
import { Cable } from 'lucide-react';
import * as m from 'motion/react-m';
import { useState } from 'react';
import { AllForwards, type AllForwardsProps } from '@/app/connections/forwards/components/all-forwards';
import { isOn } from '@/app/connections/forwards/rules';
import { Hint } from '@/components/ui/tooltip/hint';
import { press } from '@/core/motion';
import { useLocalize } from '@/core/providers';
import '../style.scss';

interface Props extends Omit<AllForwardsProps, 'local'> {
    /** Unset until the saved forwards are read. */
    local: AllForwardsProps['local'] | null;
}

/** Shows how many forwards are on, and opens the list of all of them. */
export function ForwardsButton({ local, openHost, ...props }: Props) {
    const { t } = useLocalize();
    const [open, setOpen] = useState(false);
    const count = props.statuses.filter(isOn).length;
    const label = count ? t('forwards.count', { count }) : t('forwards.title');

    return (
        <Popover open={open} onOpenChange={setOpen} container={document.body}>
            <Hint text={label}>
                <PopoverTrigger
                    className="forwards-button"
                    aria-label={label}
                    disabled={!local}
                    render={<m.button type="button" {...press} />}
                >
                    <Cable aria-hidden="true" />
                    {count > 0 && <span aria-hidden="true">{count}</span>}
                </PopoverTrigger>
            </Hint>
            <PopoverContent
                className="forwards-panel"
                aria-label={t('forwards.title')}
                side="bottom"
                align="end"
                sideOffset={4}
            >
                {local && (
                    <AllForwards
                        {...props}
                        local={local}
                        openHost={(machine) => {
                            setOpen(false);
                            openHost(machine);
                        }}
                    />
                )}
            </PopoverContent>
        </Popover>
    );
}

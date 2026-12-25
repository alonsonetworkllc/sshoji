import { pathSteps } from '@/app/files/rules';
import { useLocalize } from '@/core/providers';

interface Props {
    path: string;
    enter: (path: string) => void;
}

export function FolderPath({ path, enter }: Props) {
    const { t } = useLocalize();
    const steps = pathSteps(path);

    return (
        <nav className="folder-path" aria-label={t('files.path')} title={path}>
            {steps.map((step, index) => (
                <button
                    key={step.path}
                    type="button"
                    aria-current={index === steps.length - 1 ? 'location' : undefined}
                    onClick={() => enter(step.path)}
                >
                    {step.name}
                </button>
            ))}
        </nav>
    );
}

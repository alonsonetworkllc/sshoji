import '@/components/styles/tokens/index.css';
import '@/components/styles/base.scss';
import '@/components/styles/surfaces.scss';
import { attempt } from '@logosdx/utils';
import { RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { readSettings } from '@/app/workspace/api';
import { applyLanguage } from '@/core/locales';
import { apple } from '@/core/platform';
import { Providers } from '@/core/providers';
import { createAppRouter } from '@/router';

const router = createAppRouter();
const root = document.getElementById('root');

if (!root) throw new Error('Missing workspace root');

if (apple) document.documentElement.dataset.titleBar = 'overlay';

const [settings] = await attempt(readSettings);

// Before the first render, so the window never opens in English and then changes.
await applyLanguage(settings?.language);

createRoot(root).render(
    <StrictMode>
        <Providers>
            <RouterProvider router={router} />
        </Providers>
    </StrictMode>,
);

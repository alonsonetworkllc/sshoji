import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
    clearScreen: false,
    plugins: [
        tanstackRouter({
            target: 'react',
            routesDirectory: 'src/pages',
            generatedRouteTree: 'src/routeTree.gen.ts',
            autoCodeSplitting: true,
        }),
        react(),
    ],
    resolve: { tsconfigPaths: true },
    server: {
        host: '127.0.0.1',
        port: 1420,
        strictPort: true,
        watch: { ignored: ['**/routeTree.gen.ts'] },
    },
});

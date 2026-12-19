import { createFileRoute } from '@tanstack/react-router';
import { Workspace } from '@/app/workspace/overview/template';

export const Route = createFileRoute('/')({ component: Workspace });

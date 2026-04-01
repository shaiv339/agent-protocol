import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
    title: 'Agent Store Demo — Agent Interaction Protocol',
    description: 'A demo store app showcasing the Agent Interaction Protocol with capability manifests, policy enforcement, and tamper-evident audit logs.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="en">
            <head>
                <link
                    href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap"
                    rel="stylesheet"
                />
            </head>
            <body>{children}</body>
        </html>
    );
}


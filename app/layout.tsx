import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'World Intelligence | Global News Globe', description: 'An open global geopolitical news discovery dashboard with source attribution.' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }

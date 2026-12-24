import type { Metadata, Viewport } from 'next';
import { Special_Gothic, Special_Gothic_Condensed_One, Special_Gothic_Expanded_One } from 'next/font/google';
import type { ReactNode } from 'react';
import './globals.css';

// One family in three cuts: what the page says, what it measured, and everything to read.
const wide = Special_Gothic_Expanded_One({ subsets: ['latin'], weight: '400', variable: '--font-wide' });
const tall = Special_Gothic_Condensed_One({ subsets: ['latin'], weight: '400', variable: '--font-tall' });
const text = Special_Gothic({ subsets: ['latin'], axes: ['wdth'], variable: '--font-text' });

export const metadata: Metadata = {
  title: 'Floorkeeper: keep a coin-backed loan open through a crash',
  description:
    'Floorkeeper is an open strategy for Bytex Engine. It lowers the liquidation price of a coin-backed loan as the market falls. Every number on this page comes from a backtest you can repeat.',
};

export const viewport: Viewport = { themeColor: '#d8dbd8' };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${wide.variable} ${tall.variable} ${text.variable}`}>
      <body>{children}</body>
    </html>
  );
}

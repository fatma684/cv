import type { Metadata } from 'next';
import { Bricolage_Grotesque, Caveat, Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '@/providers/auth-provider';
import { I18nProvider } from '@/providers/i18n-provider';
import { ThemeProvider } from '@/providers/theme-provider';

const geist = Geist({ subsets: ['latin'], variable: '--font-geist', display: 'swap' });
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono', display: 'swap' });
// Design's display face for page titles.
const display = Bricolage_Grotesque({ subsets: ['latin'], weight: ['600', '700', '800'], variable: '--font-display', display: 'swap' });
// Handwritten notes next to the red circles in the CV correction preview.
const caveat = Caveat({ subsets: ['latin'], weight: ['700'], variable: '--font-hand', display: 'swap' });

export const metadata: Metadata = {
  title: 'CareerPilot AI — CV & Career Assistant',
  description:
    'Upload your CV, get matched with jobs, Ausbildung and internships abroad — and know exactly what is missing before you apply.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" suppressHydrationWarning className={`${geist.variable} ${geistMono.variable} ${display.variable} ${caveat.variable}`}>
      <body className="font-sans antialiased">
        <ThemeProvider>
          <I18nProvider>
            <AuthProvider>{children}</AuthProvider>
          </I18nProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

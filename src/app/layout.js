import localFont from 'next/font/local';
import './globals.css';
import { ThemeProvider } from '@/context/ThemeContext';
import PortfolioBackground from '@/components/background/PortfolioBackground';
import CardShards from '@/components/CardShards';

const displayFont = localFont({
  src: [
    {
      path: './fonts/playfair-display.woff2',
      style: 'normal',
      weight: '400 900',
    },
  ],
  variable: '--font-display',
  display: 'swap',
});

export const metadata = {
  title: 'Yoseph Ayalew — Full-Stack Software Engineer',
  description: 'Full-Stack Software Engineer specializing in Java, Vert.x, Angular, React, and PostgreSQL at eTech SC. Developing high-performance enterprise eHealth and SACCO systems.',
  icons: {
    icon: [
      { url: '/yo-icon.svg', type: 'image/svg+xml' },
    ],
  },
  keywords: [
    'Yoseph Ayalew',
    'Full-Stack Software Engineer',
    'Java Vert.x Developer',
    'Angular Developer',
    'PostgreSQL',
    'React Developer',
    'eTech SC',
  ],
  authors: [{ name: 'Yoseph Ayalew' }],
};

export const viewport = {
  themeColor: '#065F46',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`dark ${displayFont.variable}`} suppressHydrationWarning>
      <body className="relative antialiased min-h-screen overflow-x-hidden">
        <ThemeProvider>
          <PortfolioBackground />
          <div className="relative z-10">
            {children}
            <CardShards />
          </div>
        </ThemeProvider>
      </body>
    </html>
  );
}

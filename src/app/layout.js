import './globals.css';

export const metadata = {
  title: {
    default: 'leet-revise',
    template: '%s · leet-revise',
  },
  description:
    'Spaced repetition for DSA practice, scheduled by pattern instead of by problem.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full">{children}</body>
    </html>
  );
}

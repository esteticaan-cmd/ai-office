import './globals.css';
import type { ReactNode } from 'react';

export const metadata = {
  title: 'AI-Office · UGC-фабрика',
  description: 'Сотни UGC-роликов из одного фото товара для WB и Ozon.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}

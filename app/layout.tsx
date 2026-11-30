import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'NutriAI — Smart Calorie & Macro Tracker',
  description: 'AI-assisted food diary and calorie tracker powered by Google Gemini and USDA nutrition database.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-[#FAF9F6] text-[#1F2937] min-h-screen antialiased flex flex-col font-sans selection:bg-emerald-100 selection:text-emerald-900">
        <main className="flex-1 w-full max-w-4xl mx-auto px-4 py-4 md:py-6 pb-24 md:pb-8">
          {children}
        </main>
      </body>
    </html>
  );
}

import type { Metadata } from 'next';
import Script from 'next/script';
import './globals.css';
import FirebaseErrorBoundary from '@/components/FirebaseErrorBoundary';
import { FirebaseProvider } from '@/components/FirebaseProvider';

export const metadata: Metadata = {
  title: 'GasPlan AR - Diseño e Ingeniería de Gas Natural NAG-200 & Sigas Thermofusión',
  description:
    'Aplicación profesional de diseño e ingeniería de Gas Natural para viviendas y comercios en Argentina. Visor interactivo de planos con calibración, medición de tramos y superficies, detección con visión de IA, fórmula de Renouard linear, esquema isométrico, cómputo de cañerías Sigas Thermofusión y expediente técnico Formulario ENARGAS 3.4A.',
  openGraph: {
    title: 'GasPlan AR - Diseño e Ingeniería de Gas Natural NAG-200 & Sigas Thermofusión',
    description:
      'Aplicación profesional de diseño e ingeniería de Gas Natural para viviendas y comercios en Argentina. Visor interactivo de planos con calibración, medición de tramos y superficies, detección con visión de IA, fórmula de Renouard linear, esquema isométrico, cómputo de cañerías Sigas Thermofusión y expediente técnico Formulario ENARGAS 3.4A.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'GasPlan AR - Diseño e Ingeniería de Gas Natural NAG-200 & Sigas Thermofusión',
    description:
      'Aplicación profesional de diseño e ingeniería de Gas Natural para viviendas y comercios en Argentina. Visor interactivo de planos con calibración, medición de tramos y superficies, detección con visión de IA, fórmula de Renouard linear, esquema isométrico, cómputo de cañerías Sigas Thermofusión y expediente técnico Formulario ENARGAS 3.4A.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <head>
        <Script
          src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js"
          strategy="beforeInteractive"
        />
      </head>
      <body suppressHydrationWarning>
        <FirebaseErrorBoundary>
          <FirebaseProvider>{children}</FirebaseProvider>
        </FirebaseErrorBoundary>
      </body>
    </html>
  );
}

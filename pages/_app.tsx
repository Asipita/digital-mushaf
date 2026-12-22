import '@/styles/globals.css'
import type { AppProps } from 'next/app'
import { PwaRegistration } from '@/components/pwa-registration'

export default function App({ Component, pageProps }: AppProps) {
  return (
    <section className="min-h-screen bg-[var(--page-bg)] text-[var(--ink)] transition-colors">
      <PwaRegistration />
      <Component {...pageProps} />
    </section>
  )
}

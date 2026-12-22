import { Inter } from 'next/font/google'
import NavBar from './components/NavBar'
import './globals.css'

const inter = Inter({ subsets: ['latin'] })

export const metadata = {
  title: 'TrackAllowance — Simple Family Allowance Ledger',
  description:
    'A simple online ledger for parents to track kids allowances, sub-account savings jars, chores, interest, and AI bot updates.',
  icons: {
    icon: '/favicon.ico',
  },
  openGraph: {
    title: 'TrackAllowance — Simple Family Allowance Ledger',
    description:
      'Track kids allowances, savings sub-accounts, chores, parent-paid interest, and AI bot transactions.',
    url: 'https://www.trackallowance.com',
    siteName: 'TrackAllowance',
    type: 'website',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <head />
      <body className={`${inter.className} min-h-screen bg-[#F9FAFB] text-gray-900 antialiased`}>
        <NavBar />
        <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8">{children}</main>
      </body>
    </html>
  )
}

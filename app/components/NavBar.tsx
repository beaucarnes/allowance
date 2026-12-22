'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { auth } from '@/app/lib/firebase'
import { signOut } from 'firebase/auth'

export default function NavBar() {
  const pathname = usePathname()
  const [user, setUser] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((u) => {
      setUser(u)
      setLoading(false)
    })
    return () => unsubscribe()
  }, [])

  const handleSignOut = async () => {
    try {
      await signOut(auth)
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
      })
      window.location.href = '/'
    } catch (error) {
      console.error('Error signing out:', error)
    }
  }

  const navLinkClass = (href: string) => {
    const active = pathname === href || (href !== '/' && pathname?.startsWith(href + '/'))
    return `py-1.5 px-2.5 rounded-md text-sm transition-colors ${
      active
        ? 'font-semibold text-gray-900 bg-gray-100'
        : 'font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-50'
    }`
  }

  return (
    <nav className="bg-white border-b border-gray-200 sticky top-0 z-40">
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <div className="flex justify-between items-center h-14">
          <div className="flex items-center gap-6">
            <Link
              href="/"
              className="font-semibold text-gray-900 text-[15px] tracking-tight hover:text-gray-700"
            >
              TrackAllowance
            </Link>

            <div className="hidden md:flex items-center gap-1">
              {user && (
                <>
                  <Link href="/parent" className={navLinkClass('/parent')}>
                    Accounts
                  </Link>
                  <Link href="/parent/contributions" className={navLinkClass('/parent/contributions')}>
                    Contributions
                  </Link>
                  <Link href="/parent/ai-bot" className={navLinkClass('/parent/ai-bot')}>
                    API
                  </Link>
                </>
              )}
              <Link href="/pricing" className={navLinkClass('/pricing')}>
                Pricing
              </Link>
              <Link href="/help" className={navLinkClass('/help')}>
                Guide
              </Link>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-3">
            {loading ? null : user ? (
              <button
                onClick={handleSignOut}
                className="py-1.5 px-3 rounded-md text-sm font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors"
              >
                Sign out
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/parent"
                  className="py-1.5 px-3 rounded-md text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors"
                >
                  Sign in
                </Link>
                <Link
                  href="/parent"
                  className="py-1.5 px-3.5 rounded-md text-sm font-medium bg-slate-900 hover:bg-slate-800 text-white transition-colors"
                >
                  Get started
                </Link>
              </div>
            )}
          </div>

          {/* Mobile Menu Button */}
          <div className="md:hidden flex items-center">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-md text-gray-600 hover:bg-gray-100 text-sm font-medium"
              aria-label="Toggle Menu"
            >
              {mobileMenuOpen ? 'Close' : 'Menu'}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown */}
        {mobileMenuOpen && (
          <div className="md:hidden py-3 border-t border-gray-100 space-y-1">
            {user && (
              <>
                <Link
                  href="/parent"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block py-2 px-2.5 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Accounts
                </Link>
                <Link
                  href="/parent/contributions"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block py-2 px-2.5 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Contributions
                </Link>
                <Link
                  href="/parent/ai-bot"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block py-2 px-2.5 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  API
                </Link>
              </>
            )}
            <Link
              href="/pricing"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 px-2.5 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Pricing
            </Link>
            <Link
              href="/help"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 px-2.5 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Guide
            </Link>
            {user ? (
              <button
                onClick={handleSignOut}
                className="w-full text-left py-2 px-2.5 rounded-md text-sm font-medium text-red-700 hover:bg-gray-50"
              >
                Sign out
              </button>
            ) : (
              <Link
                href="/parent"
                onClick={() => setMobileMenuOpen(false)}
                className="block py-2 px-2.5 rounded-md text-sm font-semibold text-gray-900 hover:bg-gray-50"
              >
                Sign in
              </Link>
            )}
          </div>
        )}
      </div>
    </nav>
  )
}

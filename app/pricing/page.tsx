'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { auth, db } from '../lib/firebase'
import { doc, getDoc } from 'firebase/firestore'

export default function PricingPage() {
  const [billing, setBilling] = useState<'annual' | 'monthly'>('annual')
  const [user, setUser] = useState<any>(null)
  const [currentTier, setCurrentTier] = useState<'free' | 'pro'>('free')
  const [hasStripeCustomer, setHasStripeCustomer] = useState(false)
  const [activating, setActivating] = useState(false)
  const [openingPortal, setOpeningPortal] = useState(false)
  const [banner, setBanner] = useState<string | null>(null)

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search)
      const sessionId = params.get('session_id')
      if (params.get('success') === '1' && sessionId) {
        fetch('/api/stripe/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId }),
        })
          .then((r) => r.json())
          .then((data) => {
            if (data.ok) {
              setCurrentTier('pro')
              setHasStripeCustomer(true)
              setBanner('Family Bank Pro is now active on your account.')
            }
          })
          .catch((e) => console.error('Verification error:', e))
      } else if (params.get('canceled') === '1') {
        setBanner('Checkout was canceled. You were not charged.')
      }
    }

    const unsub = auth.onAuthStateChanged(async (u) => {
      setUser(u)
      if (u) {
        try {
          const snap = await getDoc(doc(db, 'subscriptions', u.uid))
          if (snap.exists()) {
            const data = snap.data()
            if (data?.tier === 'pro') {
              setCurrentTier('pro')
            }
            if (data?.stripeCustomerId) {
              setHasStripeCustomer(true)
            }
          }
        } catch (err) {
          console.error('Error checking subscription:', err)
        }
      }
    })
    return () => unsub()
  }, [])

  const handleUpgrade = async () => {
    if (!user) {
      window.location.href = '/parent?redirect=/pricing'
      return
    }

    setActivating(true)
    try {
      const idToken = await user.getIdToken()
      const res = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ billing }),
      })

      const data = await res.json()
      if (res.ok && data.url) {
        window.location.href = data.url
        return
      }
      alert(data.error || 'Could not start Stripe Checkout. Please try again.')
    } catch (err) {
      console.error('Error starting Stripe checkout:', err)
      alert('Could not start checkout right now. Please make sure you are signed in.')
    } finally {
      setActivating(false)
    }
  }

  const handleManageBilling = async () => {
    if (!user) return
    setOpeningPortal(true)
    try {
      const idToken = await user.getIdToken()
      const res = await fetch('/api/stripe/portal', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
        },
      })
      const data = await res.json()
      if (res.ok && data.url) {
        window.location.href = data.url
        return
      }
      alert(data.error || 'Could not open Stripe billing portal.')
    } catch (err) {
      console.error('Error opening billing portal:', err)
    } finally {
      setOpeningPortal(false)
    }
  }

  return (
    <div className="max-w-3xl mx-auto py-6 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold text-gray-900 tracking-tight">Pricing</h1>
          <p className="text-sm text-gray-600">
            One simple plan covers your whole family. No per-child fees.
          </p>
        </div>

        {/* Billing Toggle */}
        <div className="inline-flex p-0.5 bg-gray-100 rounded-md border border-gray-200 self-start text-xs font-medium">
          <button
            onClick={() => setBilling('monthly')}
            className={`px-3 py-1.5 rounded transition-colors ${
              billing === 'monthly' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'
            }`}
          >
            Monthly ($2.99)
          </button>
          <button
            onClick={() => setBilling('annual')}
            className={`px-3 py-1.5 rounded transition-colors ${
              billing === 'annual' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'
            }`}
          >
            Annual ($19/yr)
          </button>
        </div>
      </div>

      {banner && (
        <div className="text-sm font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 px-4 py-3 rounded-lg">
          {banner}
        </div>
      )}

      {/* 2-Card Plan Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
        {/* Free */}
        <div className="bg-white rounded-lg border border-gray-200 p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-gray-900">Free</h2>
            <p className="text-xs text-gray-500 mt-1">Core allowance tracking forever.</p>

            <div className="mt-5 mb-6 flex items-baseline gap-1">
              <span className="text-3xl font-semibold text-gray-900 tabular-nums">$0</span>
              <span className="text-xs text-gray-500">/ forever</span>
            </div>

            <ul className="space-y-2.5 text-sm text-gray-600 border-t border-gray-100 pt-5">
              <li>Unlimited credit &amp; debit transactions</li>
              <li>Up to 3 savings sub-accounts per child</li>
              <li>Weekly allowance tracking</li>
              <li>Read-only kid links (/name)</li>
              <li>Co-parent sharing &amp; contributions summary</li>
            </ul>
          </div>

          <div className="mt-8 pt-4 border-t border-gray-100">
            <Link
              href="/parent"
              className="block w-full text-center py-2 px-4 rounded-md border border-gray-200 hover:bg-gray-50 text-gray-900 font-medium text-sm transition-colors"
            >
              {user ? 'Go to Accounts' : 'Get started free'}
            </Link>
          </div>
        </div>

        {/* Family Bank Pro */}
        <div className="bg-white rounded-lg border-2 border-slate-900 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-gray-900">Family Bank Pro</h2>
              <span className="text-xs font-medium text-gray-500">14-day free trial</span>
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Full sub-accounts, chores, interest, and API access.
            </p>

            <div className="mt-5 mb-1 flex items-baseline gap-1">
              <span className="text-3xl font-semibold text-gray-900 tabular-nums">
                {billing === 'annual' ? '$19' : '$2.99'}
              </span>
              <span className="text-xs text-gray-500">
                {billing === 'annual' ? '/ year ($1.58/mo)' : '/ month'}
              </span>
            </div>
            <p className="text-xs text-gray-500 mb-6">
              {billing === 'annual' ? 'Save 47% compared to monthly.' : 'Cancel anytime.'}
            </p>

            <ul className="space-y-2.5 text-sm text-gray-700 border-t border-gray-100 pt-5">
              <li>Everything in Free</li>
              <li>Unlimited sub-accounts &amp; savings goals</li>
              <li>Auto-split percentage rules on deposits</li>
              <li>Parent-paid monthly compound interest</li>
              <li>Chores &amp; bounties board</li>
              <li>Personal API token for Grokbot &amp; AI assistants</li>
              <li>CSV ledger export</li>
            </ul>
          </div>

          <div className="mt-8 pt-4 border-t border-gray-100 space-y-2">
            {currentTier === 'pro' ? (
              <>
                <div className="w-full text-center py-2 px-4 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 font-medium text-sm">
                  Pro plan active
                </div>
                {hasStripeCustomer && (
                  <button
                    onClick={handleManageBilling}
                    disabled={openingPortal}
                    className="w-full py-2 px-4 rounded-md border border-gray-200 hover:bg-gray-50 text-gray-700 text-xs font-medium transition-colors"
                  >
                    {openingPortal ? 'Opening billing portal...' : 'Manage subscription in Stripe'}
                  </button>
                )}
              </>
            ) : (
              <button
                onClick={handleUpgrade}
                disabled={activating}
                className="w-full py-2 px-4 rounded-md bg-slate-900 hover:bg-slate-800 text-white font-medium text-sm transition-colors disabled:opacity-50"
              >
                {activating
                  ? 'Redirecting to Stripe...'
                  : `Start 14-day free trial (${billing === 'annual' ? '$19/yr' : '$2.99/mo'})`}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

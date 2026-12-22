'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { doc, updateDoc } from 'firebase/firestore'
import { db } from '@/app/lib/firebase'
import KidSettings from '@/app/components/KidSettings'
import ShareAccess from '@/app/components/ShareAccess'
import DashboardVisibility from '@/app/components/DashboardVisibility'
import AccountDetails from '@/app/components/AccountDetails'
import DeleteKid from '@/app/components/DeleteKid'

type KidData = {
  id: string
  name: string
  total: number
  parentId: string
  sharedWith: string[]
  public?: boolean
  slug: string
  weeklyAllowance?: number
  allowanceDay?: string
  interestRateMonthly?: number
  allowKidSubaccountTransfers?: boolean
  allowKidChoreCheckoff?: boolean
}

export default function SettingsPage({ kid }: { kid: KidData }) {
  const [interestRate, setInterestRate] = useState(
    (kid.interestRateMonthly || 0).toString()
  )
  const [allowTransfers, setAllowTransfers] = useState(
    kid.allowKidSubaccountTransfers !== false
  )
  const [allowChores, setAllowChores] = useState(
    kid.allowKidChoreCheckoff !== false
  )
  const [savingBankRules, setSavingBankRules] = useState(false)
  const [savedBankRules, setSavedBankRules] = useState(false)

  const handleSaveBankRules = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingBankRules(true)
    setSavedBankRules(false)
    try {
      await updateDoc(doc(db, 'kids', kid.id), {
        interestRateMonthly: Math.max(0, Math.min(50, parseFloat(interestRate) || 0)),
        allowKidSubaccountTransfers: allowTransfers,
        allowKidChoreCheckoff: allowChores,
      })
      setSavedBankRules(true)
      setTimeout(() => setSavedBankRules(false), 2500)
    } catch (err) {
      console.error('Error saving bank rules:', err)
      alert('Failed to save settings.')
    } finally {
      setSavingBankRules(false)
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900 tracking-tight">
            {kid.name} · Settings
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Manage allowance schedule, interest rules, sharing, and account details.
          </p>
        </div>
        <Link
          href={`/parent/kid/${kid.slug}`}
          className="bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 font-medium py-2 px-3.5 rounded-md text-xs transition-colors self-start sm:self-auto"
        >
          Back to Ledger
        </Link>
      </div>

      <div className="space-y-5">
        <section className="bg-white p-5 rounded-lg border border-gray-200 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-gray-900">Weekly Allowance</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Set the default weekly payout amount and payday.
            </p>
          </div>
          <KidSettings
            kidId={kid.id}
            initialAllowance={kid.weeklyAllowance || 0}
            initialAllowanceDay={kid.allowanceDay || 'Sunday'}
            isOwner={true}
          />
        </section>

        <section className="bg-white p-5 rounded-lg border border-gray-200 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-gray-900">
              Interest &amp; Kid Dashboard Rules
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Configure parent-paid monthly compound interest and permissions on /{kid.slug}.
            </p>
          </div>
          <form onSubmit={handleSaveBankRules} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Monthly Parent Interest Rate (%)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="50"
                  value={interestRate}
                  onChange={(e) => setInterestRate(e.target.value)}
                  className="border border-gray-300 rounded-md px-3 py-1.5 text-sm w-28 bg-white text-gray-900 tabular-nums focus:outline-none focus:ring-1 focus:ring-slate-900 focus:border-slate-900"
                />
                <span className="text-xs text-gray-500">% per month</span>
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowTransfers}
                  onChange={(e) => setAllowTransfers(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-slate-900 rounded"
                />
                <span className="text-sm text-gray-700">
                  Allow {kid.name} to create savings goals and move money between Checking &amp;
                  Sub-Accounts when signed in (does not change total balance)
                </span>
              </label>

              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowChores}
                  onChange={(e) => setAllowChores(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-slate-900 rounded"
                />
                <span className="text-sm text-gray-700">
                  Allow {kid.name} to mark chores as &ldquo;Done (Pending Parent Approval)&rdquo;
                  when signed in
                </span>
              </label>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={savingBankRules}
                className="bg-slate-900 hover:bg-slate-800 text-white font-medium py-2 px-4 rounded-md text-xs transition-colors disabled:opacity-50"
              >
                {savingBankRules ? 'Saving...' : 'Save Bank Rules'}
              </button>
              {savedBankRules && (
                <span className="text-xs font-medium text-emerald-700">Saved</span>
              )}
            </div>
          </form>
        </section>

        <section className="bg-white p-5 rounded-lg border border-gray-200 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-gray-900">Kid Dashboard Visibility</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Public links are strictly read-only for unauthenticated visitors.
            </p>
          </div>
          <DashboardVisibility kidId={kid.id} isPublic={kid.public || false} />
        </section>

        <section className="bg-white p-5 rounded-lg border border-gray-200">
          <ShareAccess kidId={kid.id} sharedWith={kid.sharedWith || []} />
        </section>

        <section className="bg-white p-5 rounded-lg border border-gray-200 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-gray-900">Account Details</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Update display name or dashboard URL slug.
            </p>
          </div>
          <AccountDetails
            kidId={kid.id}
            initialName={kid.name}
            initialSlug={kid.slug}
          />
        </section>

        <section className="bg-white p-5 rounded-lg border border-gray-200">
          <DeleteKid kidId={kid.id} kidName={kid.name} />
        </section>
      </div>
    </div>
  )
}

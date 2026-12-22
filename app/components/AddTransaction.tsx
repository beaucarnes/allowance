'use client'

import { useState, useEffect } from 'react'
import { db, auth } from '../lib/firebase'
import {
  doc,
  collection,
  getDoc,
  addDoc,
  updateDoc,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore'

interface AddTransactionProps {
  kidId: string
  kidName?: string
  weeklyAllowance?: number
}

const QUICK_AMOUNTS = [1, 2, 5, 10, 20]

export default function AddTransaction({
  kidId,
  weeklyAllowance = 0,
}: AddTransactionProps) {
  const [transaction, setTransaction] = useState({
    amount: '',
    description: '',
    type: 'debit' as 'debit' | 'credit',
    date: new Date().toISOString().split('T')[0],
  })
  const [showCustomDate, setShowCustomDate] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  const [subAccounts, setSubAccounts] = useState<
    { id: string; name: string; currentAmount: number; autoSplitPercent: number }[]
  >([])
  const [autoSplitEnabled, setAutoSplitEnabled] = useState(true)

  useEffect(() => {
    const unsubGoals = onSnapshot(collection(db, 'kids', kidId, 'goals'), (snap) => {
      const active = snap.docs
        .map((d) => ({
          id: d.id,
          name: d.data().name || 'Sub-Account',
          currentAmount: Number(d.data().currentAmount ?? d.data().savedAmount ?? 0),
          autoSplitPercent: Number(d.data().autoSplitPercent || 0),
          completed: Boolean(d.data().completed || d.data().status === 'completed'),
        }))
        .filter((g) => !g.completed)
      setSubAccounts(active)
    })

    return () => unsubGoals()
  }, [kidId])

  const splitAccounts = subAccounts.filter((a) => a.autoSplitPercent > 0)
  const totalAutoSplitPct = splitAccounts.reduce((s, a) => s + a.autoSplitPercent, 0)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const amount = parseFloat(transaction.amount)
    if (!amount || amount <= 0 || !transaction.description.trim()) return

    const finalAmount = transaction.type === 'debit' ? -Math.abs(amount) : Math.abs(amount)
    const description = transaction.description.trim()

    setIsSubmitting(true)
    try {
      const kidRef = doc(db, 'kids', kidId)
      const kidDoc = await getDoc(kidRef)

      if (!kidDoc.exists()) {
        throw new Error('Kid document does not exist!')
      }

      const currentTotal = Number(kidDoc.data().total || 0)
      const newTotal = Number((currentTotal + finalAmount).toFixed(2))

      const transactionsRef = collection(db, 'kids', kidId, 'transactions')
      await addDoc(transactionsRef, {
        amount: finalAmount,
        description,
        date: serverTimestamp(),
        parentName: auth.currentUser?.displayName || 'Parent',
        parentEmail: auth.currentUser?.email || '',
      })

      await updateDoc(kidRef, {
        total: newTotal,
      })

      let splitSummary = ''
      if (transaction.type === 'credit' && autoSplitEnabled && splitAccounts.length > 0) {
        const parts: string[] = []
        for (const acc of splitAccounts) {
          const share = Number(((amount * acc.autoSplitPercent) / 100).toFixed(2))
          if (share > 0) {
            await updateDoc(doc(db, 'kids', kidId, 'goals', acc.id), {
              currentAmount: Number((acc.currentAmount + share).toFixed(2)),
            })
            parts.push(`$${share.toFixed(2)} to ${acc.name}`)
          }
        }
        if (parts.length > 0) {
          splitSummary = ` (split: ${parts.join(', ')})`
        }
      }

      setToast(
        `Recorded ${finalAmount >= 0 ? `+$${amount.toFixed(2)}` : `-$${amount.toFixed(2)}`} for "${description}". New balance: $${newTotal.toFixed(2)}${splitSummary}`
      )
      setTimeout(() => setToast(null), 4500)

      setTransaction({
        amount: '',
        description: '',
        type: transaction.type,
        date: new Date().toISOString().split('T')[0],
      })
    } catch (err) {
      console.error('Error adding transaction:', err)
      alert('Failed to add transaction. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="bg-white p-4 sm:p-5 rounded-lg border border-gray-200 space-y-3">
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          {/* Segmented Control */}
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-gray-700 mb-1.5">
              New Transaction
            </label>
            <div className="grid grid-cols-2 p-0.5 bg-gray-100 rounded-md border border-gray-200">
              <button
                type="button"
                onClick={() => setTransaction((prev) => ({ ...prev, type: 'debit' }))}
                className={`py-1.5 text-sm font-medium rounded transition-colors ${
                  transaction.type === 'debit'
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                Spend
              </button>
              <button
                type="button"
                onClick={() => setTransaction((prev) => ({ ...prev, type: 'credit' }))}
                className={`py-1.5 text-sm font-medium rounded transition-colors ${
                  transaction.type === 'credit'
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                Deposit
              </button>
            </div>
          </div>

          {/* Amount */}
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-gray-700 mb-1.5">Amount</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-400">
                $
              </span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={transaction.amount}
                onChange={(e) =>
                  setTransaction({
                    ...transaction,
                    amount: e.target.value,
                  })
                }
                className="w-full border border-gray-300 focus:border-slate-900 rounded-md pl-7 pr-2.5 py-2 text-sm text-gray-900 tabular-nums outline-none"
                placeholder="0.00"
                required
              />
            </div>
          </div>

          {/* Description */}
          <div className="md:col-span-5">
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-medium text-gray-700">Description</label>
              <button
                type="button"
                onClick={() => setShowCustomDate((v) => !v)}
                className="text-xs text-gray-500 hover:text-gray-900"
              >
                {showCustomDate ? 'Hide date' : 'Change date'}
              </button>
            </div>
            <input
              type="text"
              value={transaction.description}
              onChange={(e) =>
                setTransaction({
                  ...transaction,
                  description: e.target.value,
                })
              }
              className="w-full border border-gray-300 focus:border-slate-900 rounded-md px-3 py-2 text-sm text-gray-900 outline-none"
              placeholder={
                transaction.type === 'debit'
                  ? 'e.g., LEGO set, Book fair, Ice cream'
                  : 'e.g., Weekly Allowance, Chore bonus, Gift'
              }
              required
            />
          </div>

          {/* Submit */}
          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2 px-4 rounded-md bg-slate-900 hover:bg-slate-800 text-white font-medium text-sm transition-colors disabled:opacity-50"
            >
              {isSubmitting ? 'Saving...' : 'Add Entry'}
            </button>
          </div>
        </div>

        {/* Subtle Quick Amount Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-gray-400 mr-1">Quick:</span>
            {QUICK_AMOUNTS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() =>
                  setTransaction((prev) => ({
                    ...prev,
                    amount: amt.toString(),
                  }))
                }
                className="px-2 py-0.5 rounded border border-gray-200 hover:border-gray-300 hover:bg-gray-50 text-gray-600 tabular-nums transition-colors"
              >
                ${amt}
              </button>
            ))}
            {weeklyAllowance > 0 && (
              <button
                type="button"
                onClick={() =>
                  setTransaction((prev) => ({
                    ...prev,
                    type: 'credit',
                    amount: weeklyAllowance.toString(),
                    description: prev.description || 'Weekly Allowance',
                  }))
                }
                className="px-2 py-0.5 rounded border border-gray-200 hover:border-gray-300 hover:bg-gray-50 text-gray-700 font-medium tabular-nums transition-colors"
              >
                Allowance (${weeklyAllowance})
              </button>
            )}
          </div>

          {showCustomDate && (
            <div className="flex items-center gap-2">
              <span className="text-gray-500">Date:</span>
              <input
                type="date"
                value={transaction.date}
                onChange={(e) =>
                  setTransaction({
                    ...transaction,
                    date: e.target.value,
                  })
                }
                className="border border-gray-300 rounded px-2 py-1 text-xs"
                max={new Date().toISOString().split('T')[0]}
                required
              />
            </div>
          )}
        </div>

        {/* Auto-Split Checkbox on Deposit */}
        {transaction.type === 'credit' && totalAutoSplitPct > 0 && (
          <label className="flex items-center gap-2 pt-2 border-t border-gray-100 text-xs text-gray-600 cursor-pointer">
            <input
              type="checkbox"
              checked={autoSplitEnabled}
              onChange={(e) => setAutoSplitEnabled(e.target.checked)}
              className="rounded border-gray-300 text-slate-900"
            />
            <span>
              Auto-split {totalAutoSplitPct}% into sub-accounts (
              {splitAccounts.map((a) => `${a.autoSplitPercent}% ${a.name}`).join(', ')})
            </span>
          </label>
        )}
      </form>

      {toast && (
        <div className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-md">
          {toast}
        </div>
      )}
    </div>
  )
}

'use client'

import { useState } from 'react'
import { doc, updateDoc } from 'firebase/firestore'
import { db } from '../lib/firebase'

interface KidSettingsProps {
  kidId: string;
  initialAllowance: number;
  initialAllowanceDay: string;
  isOwner: boolean;
}

export default function KidSettings({ 
  kidId, 
  initialAllowance, 
  initialAllowanceDay,
  isOwner 
}: KidSettingsProps) {
  const [amount, setAmount] = useState(initialAllowance.toString())
  const [day, setDay] = useState(initialAllowanceDay)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [saved, setSaved] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isOwner) return

    setIsSubmitting(true)
    setSaved(false)
    try {
      await updateDoc(doc(db, 'kids', kidId), {
        weeklyAllowance: parseFloat(amount) || 0,
        allowanceDay: day
      })
      setSaved(true)
      setTimeout(() => setSaved(false), 2500)
    } catch (error) {
      console.error('Error updating allowance:', error)
      alert('Failed to update allowance. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const daysOfWeek = [
    'Sunday',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday'
  ]

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex flex-wrap gap-4">
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">
            Weekly Amount
          </label>
          <div className="relative w-36">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-400">
              $
            </span>
            <input
              type="number"
              step="0.01"
              min="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              disabled={!isOwner || isSubmitting}
              className="w-full border border-gray-300 rounded-md pl-7 pr-3 py-1.5 text-sm bg-white text-gray-900 tabular-nums disabled:bg-gray-100 disabled:cursor-not-allowed focus:outline-none focus:ring-1 focus:ring-slate-900 focus:border-slate-900"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">
            Payment Day
          </label>
          <select
            value={day}
            onChange={(e) => setDay(e.target.value)}
            disabled={!isOwner || isSubmitting}
            className="border border-gray-300 rounded-md px-3 py-1.5 text-sm bg-white text-gray-900 disabled:bg-gray-100 disabled:cursor-not-allowed focus:outline-none focus:ring-1 focus:ring-slate-900 focus:border-slate-900"
          >
            {daysOfWeek.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      {isOwner && (
        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={isSubmitting}
            className="bg-slate-900 hover:bg-slate-800 text-white font-medium py-2 px-4 rounded-md text-xs transition-colors disabled:opacity-50"
          >
            {isSubmitting ? 'Saving...' : 'Save Changes'}
          </button>
          {saved && <span className="text-xs font-medium text-emerald-700">Saved</span>}
        </div>
      )}
    </form>
  )
}
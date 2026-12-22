'use client'

import { useState } from 'react'
import { doc, updateDoc } from 'firebase/firestore'
import { db } from '../lib/firebase'

interface DashboardVisibilityProps {
  kidId: string;
  isPublic: boolean;
}

export default function DashboardVisibility({ kidId, isPublic }: DashboardVisibilityProps) {
  const [isPublicState, setIsPublicState] = useState(isPublic)
  const [isSaving, setIsSaving] = useState(false)

  const handleVisibilityChange = async (newValue: boolean) => {
    setIsSaving(true)
    try {
      await updateDoc(doc(db, 'kids', kidId), {
        public: newValue
      })
      setIsPublicState(newValue)
    } catch (error) {
      console.error('Error updating visibility:', error)
      alert('Failed to update visibility. Please try again.')
    }
    setIsSaving(false)
  }

  return (
    <div className="space-y-2.5 text-sm">
      <label className="flex items-start gap-2.5 cursor-pointer">
        <input
          type="radio"
          checked={!isPublicState}
          onChange={() => handleVisibilityChange(false)}
          disabled={isSaving}
          className="mt-0.5 accent-slate-900"
        />
        <span className="text-gray-700">
          <span className="font-medium text-gray-900">Private</span> — Only you and shared users can
          view
        </span>
      </label>
      <label className="flex items-start gap-2.5 cursor-pointer">
        <input
          type="radio"
          checked={isPublicState}
          onChange={() => handleVisibilityChange(true)}
          disabled={isSaving}
          className="mt-0.5 accent-slate-900"
        />
        <span className="text-gray-700">
          <span className="font-medium text-gray-900">Public (Read-Only)</span> — Anyone with the
          link can view balances
        </span>
      </label>
    </div>
  )
}
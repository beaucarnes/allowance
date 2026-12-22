'use client'

import { useState } from 'react'
import { db } from '../lib/firebase'
import { doc, updateDoc, arrayUnion, arrayRemove } from 'firebase/firestore'

interface ShareAccessProps {
  kidId: string;
  sharedWith: string[];
}

export default function ShareAccess({ kidId, sharedWith }: ShareAccessProps) {
  const [email, setEmail] = useState('')
  const [sharedEmails, setSharedEmails] = useState<string[]>(sharedWith)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleShare = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email) return

    setIsSubmitting(true)
    try {
      await updateDoc(doc(db, 'kids', kidId), {
        sharedWith: arrayUnion(email.toLowerCase())
      })
      setSharedEmails(prev => [...prev, email.toLowerCase()])
      setEmail('')
    } catch (error) {
      console.error('Error sharing access:', error)
      alert('Failed to share access. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleRemove = async (emailToRemove: string) => {
    try {
      await updateDoc(doc(db, 'kids', kidId), {
        sharedWith: arrayRemove(emailToRemove)
      })
      setSharedEmails(prev => prev.filter(e => e !== emailToRemove))
    } catch (error) {
      console.error('Error removing access:', error)
      alert('Failed to remove access. Please try again.')
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-semibold text-gray-900">Share Access</h2>
        <p className="text-xs text-gray-500 mt-0.5">
          Invite another parent or guardian by Google account email to manage this ledger.
        </p>
      </div>

      <form onSubmit={handleShare}>
        <div className="flex gap-2">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="parent@example.com"
            className="flex-1 border border-gray-300 rounded-md px-3 py-1.5 text-sm bg-white text-gray-900 focus:outline-none focus:ring-1 focus:ring-slate-900 focus:border-slate-900"
            required
          />
          <button
            type="submit"
            disabled={isSubmitting}
            className="bg-slate-900 hover:bg-slate-800 text-white font-medium px-4 py-1.5 rounded-md text-xs transition-colors disabled:opacity-50"
          >
            {isSubmitting ? 'Sharing...' : 'Share'}
          </button>
        </div>
      </form>

      {sharedEmails.length > 0 ? (
        <div className="space-y-2">
          <h3 className="text-xs font-medium text-gray-500">Shared with</h3>
          <ul className="divide-y divide-gray-100 border border-gray-200 rounded-md overflow-hidden">
            {sharedEmails.map((sharedEmail) => (
              <li
                key={sharedEmail}
                className="flex justify-between items-center bg-white px-3.5 py-2.5 text-sm"
              >
                <span className="text-gray-800">{sharedEmail}</span>
                <button
                  onClick={() => handleRemove(sharedEmail)}
                  className="text-xs font-medium text-red-600 hover:text-red-700"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="text-xs text-gray-500">Not shared with anyone yet.</p>
      )}
    </div>
  )
}
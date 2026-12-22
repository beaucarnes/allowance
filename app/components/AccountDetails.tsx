'use client'

import { useState } from 'react'
import { doc, updateDoc } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useRouter } from 'next/navigation'

interface AccountDetailsProps {
  kidId: string;
  initialName: string;
  initialSlug: string;
}

const AccountDetails = ({ kidId, initialName, initialSlug }: AccountDetailsProps) => {
  const [name, setName] = useState(initialName)
  const [slug, setSlug] = useState(initialSlug)
  const [isSaving, setIsSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const router = useRouter()

  const handleSave = async () => {
    if (!name || !slug) {
      alert('Name and URL slug are required')
      return
    }

    setIsSaving(true)
    setSaved(false)
    try {
      await updateDoc(doc(db, 'kids', kidId), {
        name,
        slug
      })
      setSaved(true)
      setTimeout(() => setSaved(false), 2500)
      router.refresh()
    } catch (error) {
      console.error('Error updating account details:', error)
      alert('Failed to update account details. Please try again.')
    }
    setIsSaving(false)
  }

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-xs font-medium text-gray-600 mb-1">
          Name
        </label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={isSaving}
          className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-md bg-white text-gray-900 focus:outline-none focus:ring-1 focus:ring-slate-900 focus:border-slate-900"
        />
      </div>
      <div>
        <label className="block text-xs font-medium text-gray-600 mb-1">
          URL Slug
        </label>
        <input
          type="text"
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
          disabled={isSaving}
          className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-md bg-white text-gray-900 focus:outline-none focus:ring-1 focus:ring-slate-900 focus:border-slate-900"
        />
        <p className="mt-1 text-xs text-gray-500">
          Dashboard URL:{' '}
          <span className="font-mono text-gray-700">
            {typeof window !== 'undefined' ? `${window.location.origin}/${slug}` : `/${slug}`}
          </span>
        </p>
      </div>
      <div className="flex items-center gap-3">
        <button
          onClick={handleSave}
          disabled={isSaving}
          className="bg-slate-900 hover:bg-slate-800 text-white font-medium px-4 py-2 rounded-md text-xs transition-colors disabled:opacity-50"
        >
          {isSaving ? 'Saving...' : 'Save Changes'}
        </button>
        {saved && <span className="text-xs font-medium text-emerald-700">Saved</span>}
      </div>
    </div>
  )
}

export default AccountDetails
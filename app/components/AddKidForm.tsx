'use client'

import { useState, useCallback } from 'react'
import { db } from '../lib/firebase'
import { collection, query, where, getDocs, addDoc } from 'firebase/firestore'

function debounce<T extends (...args: any[]) => any>(func: T, wait: number): T {
  let timeout: NodeJS.Timeout
  return ((...args: any[]) => {
    clearTimeout(timeout)
    timeout = setTimeout(() => func(...args), wait)
  }) as T
}

interface AddKidFormProps {
  userId: string
  userEmail: string
  onClose: () => void
  onSuccess: () => void
}

export default function AddKidForm({ userId, userEmail, onClose, onSuccess }: AddKidFormProps) {
  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [isChecking, setIsChecking] = useState(false)
  const [isAvailable, setIsAvailable] = useState<boolean | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const createSlug = (input: string) => {
    return input.toLowerCase().replace(/[^a-z0-9]/g, '')
  }

  const handleNameChange = (value: string) => {
    setName(value)
    const newSlug = createSlug(value)
    setSlug(newSlug)
    checkSlugAvailability(newSlug)
  }

  const handleSlugChange = (value: string) => {
    const newSlug = createSlug(value)
    setSlug(newSlug)
    checkSlugAvailability(newSlug)
  }

  const checkSlugAvailability = useCallback(
    debounce(async (slugToCheck: string) => {
      if (!slugToCheck) {
        setIsAvailable(null)
        return
      }

      setIsChecking(true)
      try {
        const q = query(
          collection(db, 'kids'),
          where('slug', '==', slugToCheck)
        )
        const snapshot = await getDocs(q)
        setIsAvailable(snapshot.empty)
      } catch (error) {
        console.error('Error checking slug availability:', error)
      } finally {
        setIsChecking(false)
      }
    }, 300),
    []
  )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name || !slug || !isAvailable) return

    setIsSubmitting(true)
    try {
      await addDoc(collection(db, 'kids'), {
        name,
        slug,
        parentId: userId,
        total: 0,
        sharedWith: [],
        public: false
      })
      onSuccess()
      onClose()
    } catch (error) {
      console.error('Error adding kid:', error)
      alert('Failed to add kid. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg border border-gray-200 p-6 max-w-md w-full space-y-5">
        <div className="flex justify-between items-center">
          <div>
            <h2 className="text-base font-semibold text-gray-900">Add Child Account</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Create a ledger and read-only dashboard link.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-xs text-gray-400 hover:text-gray-700 px-2 py-1 rounded-md"
            aria-label="Close"
          >
            Close
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Child&apos;s Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-1.5 text-sm bg-white text-gray-900 focus:outline-none focus:ring-1 focus:ring-slate-900 focus:border-slate-900"
              placeholder="e.g. Judah"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Dashboard URL
            </label>
            <div className="flex items-center">
              <span className="px-2.5 py-1.5 text-sm text-gray-500 bg-gray-50 border border-r-0 border-gray-300 rounded-l-md">
                /
              </span>
              <input
                type="text"
                value={slug}
                onChange={(e) => handleSlugChange(e.target.value)}
                className={`flex-1 border rounded-r-md px-3 py-1.5 text-sm bg-white text-gray-900 font-mono focus:outline-none focus:ring-1 focus:ring-slate-900 focus:border-slate-900 ${
                  isAvailable === false ? 'border-red-500' : 'border-gray-300'
                }`}
                placeholder="unique-url"
                required
              />
            </div>
            {isChecking ? (
              <p className="text-xs text-gray-500 mt-1">Checking availability...</p>
            ) : slug && isAvailable === false ? (
              <p className="text-xs text-red-600 mt-1">This URL is already taken.</p>
            ) : slug && isAvailable ? (
              <p className="text-xs text-emerald-700 mt-1">This URL is available.</p>
            ) : null}
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              className="bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 font-medium py-2 px-3.5 rounded-md text-xs transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isAvailable || isSubmitting}
              className="bg-slate-900 hover:bg-slate-800 text-white font-medium py-2 px-4 rounded-md text-xs transition-colors disabled:opacity-50"
            >
              {isSubmitting ? 'Adding...' : 'Add Child'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
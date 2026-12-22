'use client'

import { useState } from 'react'
import { db } from '../lib/firebase'
import { doc, deleteDoc } from 'firebase/firestore'
import { useRouter } from 'next/navigation'

interface DeleteKidProps {
  kidId: string;
  kidName: string;
}

export default function DeleteKid({ kidId, kidName }: DeleteKidProps) {
  const [showConfirmation, setShowConfirmation] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const router = useRouter()

  const handleDelete = async () => {
    if (!showConfirmation) {
      setShowConfirmation(true)
      return
    }

    setIsDeleting(true)
    try {
      await deleteDoc(doc(db, 'kids', kidId))
      router.push('/parent')
    } catch (error) {
      console.error('Error deleting kid:', error)
      alert('Failed to delete. Please try again.')
      setIsDeleting(false)
      setShowConfirmation(false)
    }
  }

  return (
    <div className="space-y-3">
      <div>
        <h2 className="text-base font-semibold text-red-700">Delete Account</h2>
        <p className="text-xs text-gray-500 mt-0.5">
          This action cannot be undone. All data including transaction history will be permanently
          deleted.
        </p>
      </div>

      {showConfirmation ? (
        <div className="bg-red-50/70 border border-red-200 rounded-md p-4 space-y-3">
          <p className="text-sm text-red-800 font-medium">
            Are you sure you want to delete {kidName}&apos;s account? This cannot be undone.
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={handleDelete}
              disabled={isDeleting}
              className="bg-red-600 hover:bg-red-700 text-white font-medium px-3.5 py-1.5 rounded-md text-xs transition-colors disabled:opacity-50"
            >
              {isDeleting ? 'Deleting...' : 'Yes, Delete Account'}
            </button>
            <button
              onClick={() => setShowConfirmation(false)}
              disabled={isDeleting}
              className="bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 font-medium px-3.5 py-1.5 rounded-md text-xs transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={handleDelete}
          className="bg-white hover:bg-red-50 text-red-700 border border-red-200 font-medium px-3.5 py-1.5 rounded-md text-xs transition-colors"
        >
          Delete Account
        </button>
      )}
    </div>
  )
}
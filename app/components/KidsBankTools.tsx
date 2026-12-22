'use client'

import { useState, useEffect } from 'react'
import { db } from '../lib/firebase'
import {
  collection,
  doc,
  onSnapshot,
  updateDoc,
  serverTimestamp,
  query,
  orderBy,
} from 'firebase/firestore'
import { Chore } from '../lib/types'

interface KidsBankToolsProps {
  kidId: string
  kidName: string
  canEdit?: boolean
}

export default function KidsBankTools({ kidId, canEdit = false }: KidsBankToolsProps) {
  const [chores, setChores] = useState<Chore[]>([])
  const [isBusy, setIsBusy] = useState<string | null>(null)

  useEffect(() => {
    const q = query(collection(db, 'kids', kidId, 'chores'), orderBy('createdDate', 'desc'))
    const unsubChores = onSnapshot(q, (snap) => {
      const list = snap.docs.map((d) => {
        const data = d.data()
        return {
          id: d.id,
          title: data.title || 'Chore',
          reward: Number(data.reward || 0),
          frequency: data.frequency || 'one_time',
          icon: data.icon || '',
          status: data.status || 'open',
          completedByKidAt: data.completedByKidAt?.toDate ? data.completedByKidAt.toDate() : null,
          createdDate: data.createdDate?.toDate ? data.createdDate.toDate() : new Date(),
        } as Chore
      })
      setChores(list)
    })

    return () => unsubChores()
  }, [kidId])

  const handleMarkDone = async (chore: Chore) => {
    if (!canEdit) return
    setIsBusy(chore.id)
    try {
      await updateDoc(doc(db, 'kids', kidId, 'chores', chore.id), {
        status: 'pending_approval',
        completedByKidAt: serverTimestamp(),
      })
    } catch (err) {
      console.error('Error marking chore done:', err)
      alert('Could not update chore status.')
    } finally {
      setIsBusy(null)
    }
  }

  const activeChores = chores.filter((c) => c.status === 'open' || c.status === 'pending_approval')

  if (activeChores.length === 0) {
    return null
  }

  return (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
      <div className="px-4 py-3 border-b border-gray-200">
        <h2 className="text-sm font-semibold text-gray-900">Chores &amp; Bounties</h2>
      </div>

      <div className="divide-y divide-gray-100">
        {activeChores.map((c) => (
          <div key={c.id} className="px-4 py-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-sm font-medium text-gray-900 truncate">{c.title}</div>
              <div className="text-xs text-gray-500 tabular-nums">
                +${c.reward.toFixed(2)} · {c.frequency === 'one_time' ? 'One-time' : c.frequency}
              </div>
            </div>

            {c.status === 'pending_approval' ? (
              <span className="text-xs font-medium text-gray-500 whitespace-nowrap">Pending</span>
            ) : canEdit ? (
              <button
                disabled={isBusy === c.id}
                onClick={() => handleMarkDone(c)}
                className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium whitespace-nowrap disabled:opacity-50"
              >
                Mark done
              </button>
            ) : (
              <span className="text-xs text-gray-400 whitespace-nowrap">Open</span>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

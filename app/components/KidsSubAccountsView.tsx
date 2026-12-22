'use client'

import { useState, useEffect } from 'react'
import { db } from '../lib/firebase'
import {
  collection,
  doc,
  onSnapshot,
  addDoc,
  updateDoc,
  serverTimestamp,
  query,
  orderBy,
} from 'firebase/firestore'
import { SubAccount, SubAccountColor, SubAccountType } from '../lib/types'

interface KidsSubAccountsViewProps {
  kidId: string
  kidName: string
  allowTransfers?: boolean
}

export default function KidsSubAccountsView({
  kidId,
  allowTransfers = false,
}: KidsSubAccountsViewProps) {
  const [totalBalance, setTotalBalance] = useState<number | null>(null)
  const [canKidTransfer, setCanKidTransfer] = useState<boolean>(allowTransfers)
  const [subAccounts, setSubAccounts] = useState<SubAccount[]>([])
  const [loading, setLoading] = useState(true)

  const [transferState, setTransferState] = useState<{
    id: string
    direction: 'in' | 'out'
  } | null>(null)
  const [transferAmount, setTransferAmount] = useState('')
  const [isBusy, setIsBusy] = useState(false)

  const [showNewGoal, setShowNewGoal] = useState(false)
  const [newGoal, setNewGoal] = useState({
    name: '',
    targetAmount: '',
  })

  useEffect(() => {
    const unsubKid = onSnapshot(doc(db, 'kids', kidId), (snap) => {
      if (snap.exists()) {
        const data = snap.data()
        setTotalBalance(Number(data?.total || 0))
        setCanKidTransfer(Boolean(allowTransfers && data?.allowKidSubaccountTransfers !== false))
      }
    })

    const q = query(collection(db, 'kids', kidId, 'goals'), orderBy('createdDate', 'desc'))
    const unsubGoals = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => {
          const data = d.data()
          return {
            id: d.id,
            name: data.name || 'Savings Goal',
            type: (data.type as SubAccountType) || (data.targetAmount > 0 ? 'goal' : 'bucket'),
            icon: data.icon || '',
            color: (data.color as SubAccountColor) || 'blue',
            currentAmount: Number(data.currentAmount ?? data.savedAmount ?? 0),
            targetAmount: Number(data.targetAmount || 0),
            autoSplitPercent: Number(data.autoSplitPercent || 0),
            description: data.description || null,
            targetDate: data.targetDate?.toDate ? data.targetDate.toDate() : null,
            completed: Boolean(data.completed || data.status === 'completed'),
            completedDate: data.completedDate?.toDate ? data.completedDate.toDate() : null,
            createdDate: data.createdDate?.toDate ? data.createdDate.toDate() : new Date(),
          } as SubAccount
        })
        setSubAccounts(list)
        setLoading(false)
      },
      (err) => {
        console.error('Error loading kid sub-accounts:', err)
        setLoading(false)
      }
    )

    return () => {
      unsubKid()
      unsubGoals()
    }
  }, [kidId, allowTransfers])

  if (loading || totalBalance === null) {
    return (
      <div className="bg-white rounded-lg border border-gray-200 p-4 text-sm text-gray-400">
        Loading balances...
      </div>
    )
  }

  const activeAccounts = subAccounts.filter((a) => !a.completed)
  const completedAccounts = subAccounts.filter((a) => a.completed)
  const totalAllocated = activeAccounts.reduce((sum, a) => sum + (a.currentAmount || 0), 0)
  const spendableBalance = Number((totalBalance - totalAllocated).toFixed(2))

  const handleKidTransfer = async (acc: SubAccount) => {
    if (!transferState) return
    const raw = parseFloat(transferAmount)
    if (!raw || raw <= 0) return
    const amount = Number(raw.toFixed(2))

    if (transferState.direction === 'in' && amount > Math.max(0, spendableBalance)) {
      alert(`Only $${Math.max(0, spendableBalance).toFixed(2)} available in Checking.`)
      return
    }
    if (transferState.direction === 'out' && amount > acc.currentAmount) {
      alert(`Only $${acc.currentAmount.toFixed(2)} saved in "${acc.name}".`)
      return
    }

    setIsBusy(true)
    try {
      const next =
        transferState.direction === 'in'
          ? Number((acc.currentAmount + amount).toFixed(2))
          : Number((acc.currentAmount - amount).toFixed(2))
      await updateDoc(doc(db, 'kids', kidId, 'goals', acc.id), {
        currentAmount: next,
      })
      setTransferState(null)
      setTransferAmount('')
    } catch (err) {
      console.error('Error transferring between sub-accounts:', err)
      alert('Could not move money right now.')
    } finally {
      setIsBusy(false)
    }
  }

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newGoal.name.trim()) return
    const target = parseFloat(newGoal.targetAmount) || 0

    setIsBusy(true)
    try {
      await addDoc(collection(db, 'kids', kidId, 'goals'), {
        name: newGoal.name.trim(),
        type: target > 0 ? 'goal' : 'bucket',
        icon: '',
        color: 'blue',
        currentAmount: 0,
        targetAmount: Math.max(0, target),
        autoSplitPercent: 0,
        description: null,
        targetDate: null,
        completed: false,
        createdDate: serverTimestamp(),
      })
      setShowNewGoal(false)
      setNewGoal({ name: '', targetAmount: '' })
    } catch (err) {
      console.error('Error creating goal:', err)
      alert('Sign in with parent or shared access to create a goal.')
    } finally {
      setIsBusy(false)
    }
  }

  return (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
      <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-gray-900">Sub-Accounts</h2>
        {canKidTransfer && (
          <button
            onClick={() => setShowNewGoal(true)}
            className="text-xs font-medium text-gray-900 hover:underline"
          >
            + New
          </button>
        )}
      </div>

      <div className="divide-y divide-gray-100">
        {/* Checking */}
        <div className="px-4 py-3 flex items-center justify-between">
          <div>
            <div className="text-sm font-medium text-gray-900">Checking</div>
            <div className="text-xs text-gray-500">Available to spend</div>
          </div>
          <span
            className={`text-sm font-semibold tabular-nums ${
              spendableBalance < 0 ? 'text-red-700' : 'text-gray-900'
            }`}
          >
            ${spendableBalance.toFixed(2)}
          </span>
        </div>

        {/* Active Sub-Accounts */}
        {activeAccounts.map((acc) => {
          const isGoal = acc.type === 'goal' && acc.targetAmount > 0
          const pct = isGoal ? Math.min(100, (acc.currentAmount / acc.targetAmount) * 100) : 100
          const isTransferOpen = transferState?.id === acc.id

          return (
            <div key={acc.id} className="px-4 py-3 space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-medium text-gray-900 truncate">{acc.name}</span>
                <span className="text-right whitespace-nowrap tabular-nums">
                  <span className="text-sm font-semibold text-gray-900">
                    ${acc.currentAmount.toFixed(2)}
                  </span>
                  {isGoal && (
                    <span className="text-xs text-gray-400"> / ${acc.targetAmount.toFixed(2)}</span>
                  )}
                </span>
              </div>

              {isGoal && (
                <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-slate-900 rounded-full transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              )}

              {canKidTransfer && (
                <div className="pt-0.5">
                  {isTransferOpen ? (
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-xs text-gray-500">
                        <span>
                          {transferState.direction === 'in'
                            ? 'Move from Checking'
                            : 'Move to Checking'}
                        </span>
                        <button
                          onClick={() => {
                            setTransferState(null)
                            setTransferAmount('')
                          }}
                          className="text-gray-400 hover:text-gray-700"
                        >
                          Cancel
                        </button>
                      </div>
                      <div className="flex gap-1.5">
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          value={transferAmount}
                          onChange={(e) => setTransferAmount(e.target.value)}
                          placeholder="0.00"
                          className="flex-1 border border-gray-300 rounded px-2 py-1 text-xs tabular-nums"
                        />
                        <button
                          disabled={isBusy}
                          onClick={() => handleKidTransfer(acc)}
                          className="px-2.5 py-1 rounded bg-slate-900 text-white text-xs font-medium"
                        >
                          Move
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-3 text-xs text-gray-500">
                      <button
                        disabled={spendableBalance <= 0}
                        onClick={() => {
                          setTransferState({ id: acc.id, direction: 'in' })
                          setTransferAmount('')
                        }}
                        className="hover:text-gray-900 disabled:opacity-40"
                      >
                        + Add
                      </button>
                      <button
                        disabled={acc.currentAmount <= 0}
                        onClick={() => {
                          setTransferState({ id: acc.id, direction: 'out' })
                          setTransferAmount('')
                        }}
                        className="hover:text-gray-900 disabled:opacity-40"
                      >
                        Move out
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        })}

        {completedAccounts.length > 0 && (
          <div className="px-4 py-2.5 bg-gray-50/70 text-xs text-gray-500">
            Completed: {completedAccounts.map((a) => a.name).join(', ')}
          </div>
        )}
      </div>

      {/* Create Goal Modal (only accessible when authenticated with access) */}
      {showNewGoal && canKidTransfer && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg border border-gray-200 max-w-sm w-full p-5 shadow-lg space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-semibold text-gray-900">New Sub-Account</h3>
              <button
                onClick={() => setShowNewGoal(false)}
                className="text-xs text-gray-400 hover:text-gray-700"
              >
                Close
              </button>
            </div>
            <form onSubmit={handleCreateGoal} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Name</label>
                <input
                  type="text"
                  value={newGoal.name}
                  onChange={(e) => setNewGoal({ ...newGoal, name: e.target.value })}
                  placeholder="e.g., Bike Fund"
                  className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Target Amount (optional)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={newGoal.targetAmount}
                  onChange={(e) => setNewGoal({ ...newGoal, targetAmount: e.target.value })}
                  placeholder="100.00"
                  className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowNewGoal(false)}
                  className="px-3 py-1.5 rounded-md border border-gray-200 text-xs font-medium text-gray-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isBusy}
                  className="px-3.5 py-1.5 rounded-md bg-slate-900 text-white text-xs font-medium"
                >
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

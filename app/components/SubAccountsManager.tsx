'use client'

import { useState, useEffect } from 'react'
import { db, auth } from '../lib/firebase'
import {
  collection,
  doc,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  increment,
  query,
  orderBy,
} from 'firebase/firestore'
import { SubAccount, SubAccountColor, SubAccountType } from '../lib/types'

interface SubAccountsManagerProps {
  kidId: string
  kidName: string
  weeklyAllowance?: number
}

export default function SubAccountsManager({
  kidId,
  kidName,
  weeklyAllowance = 0,
}: SubAccountsManagerProps) {
  const [totalBalance, setTotalBalance] = useState<number>(0)
  const [subAccounts, setSubAccounts] = useState<SubAccount[]>([])
  const [isLoading, setIsLoading] = useState(true)

  // Modal state for Create / Edit
  const [showModal, setShowModal] = useState(false)
  const [editingAccount, setEditingAccount] = useState<SubAccount | null>(null)
  const [formData, setFormData] = useState({
    name: '',
    type: 'goal' as SubAccountType,
    targetAmount: '',
    autoSplitPercent: '0',
    description: '',
    initialAmount: '',
  })

  // Active row action state
  const [activeAction, setActiveAction] = useState<{
    id: string
    mode: 'deposit' | 'withdraw' | 'spend'
  } | null>(null)
  const [actionAmount, setActionAmount] = useState('')
  const [actionNote, setActionNote] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Auto-split modal state
  const [showSplitModal, setShowSplitModal] = useState(false)
  const [splitBaseAmount, setSplitBaseAmount] = useState('')

  useEffect(() => {
    const unsubKid = onSnapshot(doc(db, 'kids', kidId), (snap) => {
      if (snap.exists()) {
        setTotalBalance(Number(snap.data()?.total || 0))
      }
    })

    const goalsRef = collection(db, 'kids', kidId, 'goals')
    const q = query(goalsRef, orderBy('createdDate', 'desc'))
    const unsubGoals = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => {
          const data = d.data()
          return {
            id: d.id,
            name: data.name || 'Sub-Account',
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
            createdDate: data.createdDate?.toDate
              ? data.createdDate.toDate()
              : data.createdAt?.toDate
              ? data.createdAt.toDate()
              : new Date(),
          } as SubAccount
        })
        setSubAccounts(list)
        setIsLoading(false)
      },
      (err) => {
        console.error('Error listening to sub-accounts:', err)
        setIsLoading(false)
      }
    )

    return () => {
      unsubKid()
      unsubGoals()
    }
  }, [kidId])

  const activeAccounts = subAccounts.filter((a) => !a.completed)
  const completedAccounts = subAccounts.filter((a) => a.completed)
  const totalAllocated = activeAccounts.reduce((sum, a) => sum + (a.currentAmount || 0), 0)
  const spendableBalance = Number((totalBalance - totalAllocated).toFixed(2))
  const totalAutoSplitPercent = activeAccounts.reduce((sum, a) => sum + (a.autoSplitPercent || 0), 0)

  const openCreateModal = () => {
    setEditingAccount(null)
    setFormData({
      name: '',
      type: 'goal',
      targetAmount: '',
      autoSplitPercent: '0',
      description: '',
      initialAmount: '',
    })
    setShowModal(true)
  }

  const openEditModal = (account: SubAccount) => {
    setEditingAccount(account)
    setFormData({
      name: account.name,
      type: account.type,
      targetAmount: account.targetAmount > 0 ? account.targetAmount.toString() : '',
      autoSplitPercent: (account.autoSplitPercent || 0).toString(),
      description: account.description || '',
      initialAmount: '',
    })
    setShowModal(true)
  }

  const handleSaveSubAccount = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.name.trim()) return

    const targetAmount =
      formData.type === 'goal' ? Math.max(0, parseFloat(formData.targetAmount) || 0) : 0
    if (formData.type === 'goal' && targetAmount <= 0) {
      alert('Enter a target amount greater than $0, or switch to an ongoing Savings Bucket.')
      return
    }

    const autoSplitPercent = Math.min(100, Math.max(0, parseFloat(formData.autoSplitPercent) || 0))
    const initialAmount = !editingAccount ? Math.max(0, parseFloat(formData.initialAmount) || 0) : 0

    if (!editingAccount && initialAmount > Math.max(0, spendableBalance)) {
      alert(
        `Initial transfer ($${initialAmount.toFixed(2)}) cannot exceed Checking ($${Math.max(
          0,
          spendableBalance
        ).toFixed(2)}).`
      )
      return
    }

    setIsSubmitting(true)
    try {
      const payload: Record<string, any> = {
        name: formData.name.trim(),
        type: formData.type,
        targetAmount,
        autoSplitPercent,
        description: formData.description.trim() || null,
      }

      if (editingAccount) {
        await updateDoc(doc(db, 'kids', kidId, 'goals', editingAccount.id), payload)
      } else {
        await addDoc(collection(db, 'kids', kidId, 'goals'), {
          ...payload,
          icon: '',
          color: 'blue',
          currentAmount: initialAmount,
          completed: false,
          createdDate: serverTimestamp(),
        })
      }
      setShowModal(false)
      setEditingAccount(null)
    } catch (err) {
      console.error('Error saving sub-account:', err)
      alert('Failed to save sub-account.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleCardAction = async (account: SubAccount) => {
    if (!activeAction) return
    const rawAmount = parseFloat(actionAmount)
    if (!rawAmount || rawAmount <= 0) return

    const amount = Number(rawAmount.toFixed(2))
    setIsSubmitting(true)

    try {
      const goalRef = doc(db, 'kids', kidId, 'goals', account.id)

      if (activeAction.mode === 'deposit') {
        if (amount > Math.max(0, spendableBalance)) {
          alert(`Not enough in Checking ($${Math.max(0, spendableBalance).toFixed(2)} available).`)
          setIsSubmitting(false)
          return
        }
        await updateDoc(goalRef, {
          currentAmount: Number((account.currentAmount + amount).toFixed(2)),
        })
      } else if (activeAction.mode === 'withdraw') {
        if (amount > account.currentAmount) {
          alert(`Cannot withdraw more than $${account.currentAmount.toFixed(2)}.`)
          setIsSubmitting(false)
          return
        }
        await updateDoc(goalRef, {
          currentAmount: Number((account.currentAmount - amount).toFixed(2)),
        })
      } else if (activeAction.mode === 'spend') {
        if (amount > account.currentAmount) {
          alert(`Cannot spend more than $${account.currentAmount.toFixed(2)}.`)
          setIsSubmitting(false)
          return
        }
        const nextSubAmount = Number((account.currentAmount - amount).toFixed(2))
        const reachedGoal =
          account.type === 'goal' && account.currentAmount >= account.targetAmount && nextSubAmount === 0
        const description = actionNote.trim()
          ? `[${account.name}] ${actionNote.trim()}`
          : `Spent from ${account.name}`

        await addDoc(collection(db, 'kids', kidId, 'transactions'), {
          amount: -amount,
          description,
          date: serverTimestamp(),
          parentName: auth.currentUser?.displayName || 'Parent',
          parentEmail: auth.currentUser?.email || '',
          category: 'goal_purchase',
          subAccountId: account.id,
          subAccountName: account.name,
        })

        await updateDoc(doc(db, 'kids', kidId), {
          total: increment(-amount),
        })

        await updateDoc(goalRef, {
          currentAmount: nextSubAmount,
          ...(reachedGoal ? { completed: true, completedDate: serverTimestamp() } : {}),
        })
      }

      setActiveAction(null)
      setActionAmount('')
      setActionNote('')
    } catch (err) {
      console.error('Error performing sub-account action:', err)
      alert('Operation failed.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDeleteSubAccount = async (account: SubAccount) => {
    const msg =
      account.currentAmount > 0
        ? `Delete "${account.name}"? Its $${account.currentAmount.toFixed(2)} balance will return to ${kidName}'s Checking.`
        : `Delete "${account.name}"?`
    if (!confirm(msg)) return

    try {
      await deleteDoc(doc(db, 'kids', kidId, 'goals', account.id))
    } catch (err) {
      console.error('Error deleting sub-account:', err)
      alert('Failed to delete sub-account.')
    }
  }

  const handleAutoSplitDistribute = async (e: React.FormEvent) => {
    e.preventDefault()
    const baseAmount = parseFloat(splitBaseAmount)
    if (!baseAmount || baseAmount <= 0) return

    const rulesAccounts = activeAccounts.filter((a) => a.autoSplitPercent > 0)
    const totalNeeded = rulesAccounts.reduce(
      (sum, a) => sum + Number(((baseAmount * a.autoSplitPercent) / 100).toFixed(2)),
      0
    )

    if (totalNeeded > Math.max(0, spendableBalance)) {
      alert(
        `Splitting $${baseAmount.toFixed(2)} requires $${totalNeeded.toFixed(2)}, but only $${Math.max(
          0,
          spendableBalance
        ).toFixed(2)} is in Checking.`
      )
      return
    }

    setIsSubmitting(true)
    try {
      for (const acc of rulesAccounts) {
        const share = Number(((baseAmount * acc.autoSplitPercent) / 100).toFixed(2))
        if (share > 0) {
          await updateDoc(doc(db, 'kids', kidId, 'goals', acc.id), {
            currentAmount: Number((acc.currentAmount + share).toFixed(2)),
          })
        }
      }
      setShowSplitModal(false)
      setSplitBaseAmount('')
    } catch (err) {
      console.error('Error auto-splitting:', err)
      alert('Failed to distribute funds.')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isLoading) {
    return (
      <div className="bg-white rounded-lg border border-gray-200 p-4 text-sm text-gray-400">
        Loading sub-accounts...
      </div>
    )
  }

  return (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-gray-900">Sub-Accounts</h2>
        <div className="flex items-center gap-2">
          {totalAutoSplitPercent > 0 && spendableBalance > 0 && (
            <button
              onClick={() => {
                setSplitBaseAmount(
                  weeklyAllowance > 0 && weeklyAllowance <= spendableBalance
                    ? weeklyAllowance.toFixed(2)
                    : spendableBalance.toFixed(2)
                )
                setShowSplitModal(true)
              }}
              className="text-xs font-medium text-gray-600 hover:text-gray-900"
            >
              Split ({totalAutoSplitPercent}%)
            </button>
          )}
          <button
            onClick={openCreateModal}
            className="text-xs font-medium text-gray-900 hover:underline"
          >
            + New
          </button>
        </div>
      </div>

      {/* Rows */}
      <div className="divide-y divide-gray-100">
        {/* Checking Row */}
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

        {/* Sub-Account Rows */}
        {activeAccounts.map((acc) => {
          const isGoal = acc.type === 'goal' && acc.targetAmount > 0
          const progressPct = isGoal
            ? Math.min(100, (acc.currentAmount / acc.targetAmount) * 100)
            : 100
          const isActionOpen = activeAction?.id === acc.id

          return (
            <div key={acc.id} className="px-4 py-3 space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-gray-900 truncate">{acc.name}</div>
                  {acc.autoSplitPercent > 0 && (
                    <div className="text-[11px] text-gray-500">
                      {acc.autoSplitPercent}% auto-split
                    </div>
                  )}
                </div>
                <div className="text-right whitespace-nowrap tabular-nums">
                  <span className="text-sm font-semibold text-gray-900">
                    ${acc.currentAmount.toFixed(2)}
                  </span>
                  {isGoal && (
                    <span className="text-xs text-gray-400"> / ${acc.targetAmount.toFixed(2)}</span>
                  )}
                </div>
              </div>

              {isGoal && (
                <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-slate-900 rounded-full transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              )}

              {/* Action Controls */}
              {isActionOpen ? (
                <div className="pt-2 space-y-2">
                  <div className="flex items-center justify-between text-xs text-gray-600">
                    <span>
                      {activeAction.mode === 'deposit' && 'Move from Checking'}
                      {activeAction.mode === 'withdraw' && 'Move back to Checking'}
                      {activeAction.mode === 'spend' && 'Spend from sub-account'}
                    </span>
                    <button
                      onClick={() => {
                        setActiveAction(null)
                        setActionAmount('')
                        setActionNote('')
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
                      value={actionAmount}
                      onChange={(e) => setActionAmount(e.target.value)}
                      placeholder="0.00"
                      className="w-24 border border-gray-300 rounded px-2 py-1 text-xs tabular-nums"
                    />
                    {activeAction.mode === 'spend' && (
                      <input
                        type="text"
                        value={actionNote}
                        onChange={(e) => setActionNote(e.target.value)}
                        placeholder="Note"
                        className="flex-1 min-w-0 border border-gray-300 rounded px-2 py-1 text-xs"
                      />
                    )}
                    <button
                      disabled={isSubmitting}
                      onClick={() => handleCardAction(acc)}
                      className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium disabled:opacity-50"
                    >
                      Save
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between pt-0.5 text-xs">
                  <div className="flex items-center gap-3 text-gray-500">
                    <button
                      disabled={spendableBalance <= 0}
                      onClick={() => {
                        setActiveAction({ id: acc.id, mode: 'deposit' })
                        setActionAmount('')
                      }}
                      className="hover:text-gray-900 disabled:opacity-40"
                    >
                      + Fund
                    </button>
                    <button
                      disabled={acc.currentAmount <= 0}
                      onClick={() => {
                        setActiveAction({ id: acc.id, mode: 'withdraw' })
                        setActionAmount('')
                      }}
                      className="hover:text-gray-900 disabled:opacity-40"
                    >
                      Withdraw
                    </button>
                    <button
                      disabled={acc.currentAmount <= 0}
                      onClick={() => {
                        setActiveAction({ id: acc.id, mode: 'spend' })
                        setActionAmount(acc.currentAmount.toFixed(2))
                        setActionNote(acc.name)
                      }}
                      className="hover:text-gray-900 disabled:opacity-40"
                    >
                      Spend
                    </button>
                  </div>
                  <div className="flex items-center gap-2 text-gray-400">
                    <button onClick={() => openEditModal(acc)} className="hover:text-gray-800">
                      Edit
                    </button>
                    <button
                      onClick={() => handleDeleteSubAccount(acc)}
                      className="hover:text-red-700"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              )}
            </div>
          )
        })}

        {activeAccounts.length === 0 && (
          <div className="px-4 py-4 text-xs text-gray-500">
            No sub-accounts yet.{' '}
            <button onClick={openCreateModal} className="text-gray-900 font-medium underline">
              Create a savings goal or jar
            </button>
            .
          </div>
        )}

        {completedAccounts.length > 0 && (
          <div className="px-4 py-2.5 bg-gray-50/70 text-xs text-gray-500">
            Completed goals: {completedAccounts.map((a) => a.name).join(', ')}
          </div>
        )}
      </div>

      {/* Create / Edit Sub-Account Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg border border-gray-200 max-w-md w-full p-5 shadow-lg space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-gray-900">
                {editingAccount ? 'Edit Sub-Account' : 'New Sub-Account'}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="text-xs text-gray-400 hover:text-gray-700"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleSaveSubAccount} className="space-y-3.5 text-sm">
              <div className="grid grid-cols-2 p-0.5 bg-gray-100 rounded-md border border-gray-200 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, type: 'goal' })}
                  className={`py-1.5 rounded ${
                    formData.type === 'goal' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'
                  }`}
                >
                  Target Goal
                </button>
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, type: 'bucket' })}
                  className={`py-1.5 rounded ${
                    formData.type === 'bucket'
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-500'
                  }`}
                >
                  Savings Bucket
                </button>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Name</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder={formData.type === 'goal' ? 'e.g., Bike Fund' : 'e.g., Giving'}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
                  required
                />
              </div>

              {formData.type === 'goal' && (
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Target Amount ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={formData.targetAmount}
                    onChange={(e) => setFormData({ ...formData, targetAmount: e.target.value })}
                    placeholder="100.00"
                    className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm tabular-nums"
                    required
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Auto-Split (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={formData.autoSplitPercent}
                    onChange={(e) =>
                      setFormData({ ...formData, autoSplitPercent: e.target.value })
                    }
                    className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm tabular-nums"
                  />
                </div>

                {!editingAccount && (
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Initial Transfer ($)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={formData.initialAmount}
                      onChange={(e) => setFormData({ ...formData, initialAmount: e.target.value })}
                      placeholder="0.00"
                      className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm tabular-nums"
                    />
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-3.5 py-2 rounded-md border border-gray-200 text-xs font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium disabled:opacity-50"
                >
                  {isSubmitting ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Auto-Split Modal */}
      {showSplitModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg border border-gray-200 max-w-sm w-full p-5 shadow-lg space-y-4">
            <h3 className="text-base font-semibold text-gray-900">Auto-Split from Checking</h3>
            <form onSubmit={handleAutoSplitDistribute} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Base amount to split ($)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={splitBaseAmount}
                  onChange={(e) => setSplitBaseAmount(e.target.value)}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm tabular-nums"
                  required
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowSplitModal(false)}
                  className="px-3 py-1.5 rounded-md border border-gray-200 text-xs font-medium text-gray-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-3.5 py-1.5 rounded-md bg-slate-900 text-white text-xs font-medium"
                >
                  Apply Split
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

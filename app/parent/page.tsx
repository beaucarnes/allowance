'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { auth, db } from '../lib/firebase'
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth'
import {
  collection,
  query,
  where,
  getDocs,
  or,
  doc,
  addDoc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore'
import Link from 'next/link'
import AddKidForm from '../components/AddKidForm'

export default function ParentDashboard() {
  const [user, setUser] = useState<any>(null)
  const [kids, setKids] = useState<any[]>([])
  const [subAccountStats, setSubAccountStats] = useState<
    Record<string, { count: number; allocated: number }>
  >({})
  const [pendingChoreCount, setPendingChoreCount] = useState<Record<string, number>>({})
  const router = useRouter()
  const [showAddKidForm, setShowAddKidForm] = useState(false)

  // Inline quick transaction state per kid card
  const [quickTxKidId, setQuickTxKidId] = useState<string | null>(null)
  const [quickType, setQuickType] = useState<'debit' | 'credit'>('debit')
  const [quickAmount, setQuickAmount] = useState('')
  const [quickDesc, setQuickDesc] = useState('')
  const [quickSaving, setQuickSaving] = useState(false)

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (u) => {
      setUser(u)
      if (u) {
        const idToken = await u.getIdToken(true)
        try {
          const response = await fetch('/api/auth/session', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ idToken }),
            credentials: 'include',
          })

          if (response.ok) {
            fetchKids(u.uid, u.email || '')
          } else {
            console.error('Failed to refresh session')
          }
        } catch (error) {
          console.error('Error refreshing session:', error)
        }
      }
    })

    return () => unsubscribe()
  }, [])

  const fetchKids = async (parentId: string, email: string) => {
    try {
      const kidsQuery = query(
        collection(db, 'kids'),
        or(where('parentId', '==', parentId), where('sharedWith', 'array-contains', email))
      )

      const kidsSnapshot = await getDocs(kidsQuery)
      const allKids = kidsSnapshot.docs.map((d) => ({ id: d.id, ...d.data() }))
      const uniqueKids = Array.from(new Map(allKids.map((kid) => [kid.id, kid])).values())

      setKids(uniqueKids)

      const statsMap: Record<string, { count: number; allocated: number }> = {}
      const choresMap: Record<string, number> = {}

      await Promise.all(
        uniqueKids.map(async (kid: any) => {
          try {
            const goalsSnap = await getDocs(collection(db, 'kids', kid.id, 'goals'))
            const activeGoals = goalsSnap.docs
              .map((d) => d.data())
              .filter((g) => !g.completed && g.status !== 'completed')
            const allocated = activeGoals.reduce(
              (sum, g) => sum + Number(g.currentAmount ?? g.savedAmount ?? 0),
              0
            )
            statsMap[kid.id] = { count: activeGoals.length, allocated }

            const choresSnap = await getDocs(collection(db, 'kids', kid.id, 'chores'))
            const pending = choresSnap.docs.filter(
              (d) => d.data()?.status === 'pending_approval'
            ).length
            choresMap[kid.id] = pending
          } catch {
            statsMap[kid.id] = { count: 0, allocated: 0 }
            choresMap[kid.id] = 0
          }
        })
      )

      setSubAccountStats(statsMap)
      setPendingChoreCount(choresMap)
    } catch (err) {
      console.error('Error fetching kids:', err)
    }
  }

  const handleQuickTransaction = async (e: React.FormEvent, kid: any) => {
    e.preventDefault()
    const amt = parseFloat(quickAmount)
    if (!amt || amt <= 0 || !quickDesc.trim()) return

    const finalAmount = quickType === 'debit' ? -Math.abs(amt) : Math.abs(amt)
    const nextTotal = Number((Number(kid.total || 0) + finalAmount).toFixed(2))

    setQuickSaving(true)
    try {
      await addDoc(collection(db, 'kids', kid.id, 'transactions'), {
        amount: finalAmount,
        description: quickDesc.trim(),
        date: serverTimestamp(),
        parentName: user?.displayName || 'Parent',
        parentEmail: user?.email || '',
      })
      await updateDoc(doc(db, 'kids', kid.id), {
        total: nextTotal,
      })

      setKids((prev) => prev.map((k) => (k.id === kid.id ? { ...k, total: nextTotal } : k)))
      setQuickTxKidId(null)
      setQuickAmount('')
      setQuickDesc('')
    } catch (err) {
      console.error('Error adding quick transaction:', err)
      alert('Failed to record transaction.')
    } finally {
      setQuickSaving(false)
    }
  }

  const handleLogin = async () => {
    const provider = new GoogleAuthProvider()
    provider.setCustomParameters({
      prompt: 'select_account',
    })

    try {
      const result = await signInWithPopup(auth, provider)
      const idToken = await result.user.getIdToken()

      const response = await fetch('/api/auth/session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ idToken }),
        credentials: 'include',
      })

      if (response.ok) {
        await new Promise((resolve) => setTimeout(resolve, 500))
        const urlParams = new URLSearchParams(window.location.search)
        const redirect = urlParams.get('redirect')
        if (redirect) {
          router.push(redirect)
        } else {
          router.refresh()
        }
      } else {
        alert('Failed to create session. Please try again.')
      }
    } catch (error) {
      console.error('Error signing in with Google:', error)
      alert('Failed to sign in. Please try again.')
    }
  }

  if (!user) {
    return (
      <div className="max-w-sm mx-auto my-16 bg-white p-7 rounded-lg border border-gray-200 space-y-5">
        <div className="space-y-1.5">
          <h1 className="text-xl font-semibold text-gray-900">Sign in to TrackAllowance</h1>
          <p className="text-sm text-gray-600">
            Manage allowances, savings sub-accounts, chores, and ledger entries.
          </p>
        </div>
        <button
          onClick={handleLogin}
          className="w-full bg-slate-900 hover:bg-slate-800 text-white font-medium py-2.5 px-4 rounded-lg text-sm transition-colors"
        >
          Continue with Google
        </button>
      </div>
    )
  }

  const totalFamilyBalance = kids.reduce((sum, k) => sum + Number(k.total || 0), 0)
  const totalFamilySaved = Object.values(subAccountStats).reduce((s, v) => s + v.allocated, 0)
  const totalFamilyChecking = totalFamilyBalance - totalFamilySaved

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900 tracking-tight">Accounts</h1>
          <p className="text-sm text-gray-500 mt-0.5">{user.email}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/parent/contributions"
            className="bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 font-medium py-2 px-3.5 rounded-lg text-sm transition-colors"
          >
            Contributions
          </Link>
          <Link
            href="/parent/ai-bot"
            className="bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 font-medium py-2 px-3.5 rounded-lg text-sm transition-colors"
          >
            API Token
          </Link>
          <button
            onClick={() => setShowAddKidForm(true)}
            className="bg-slate-900 hover:bg-slate-800 text-white font-medium py-2 px-4 rounded-lg text-sm transition-colors"
          >
            Add Child
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      {kids.length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200 grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-gray-200">
          <div className="p-4 sm:p-5">
            <div className="text-xs font-medium text-gray-500">Total Balance</div>
            <div className="text-2xl font-semibold text-gray-900 mt-1 tabular-nums">
              ${totalFamilyBalance.toFixed(2)}
            </div>
            <div className="text-xs text-gray-400 mt-0.5">
              {kids.length} {kids.length === 1 ? 'account' : 'accounts'}
            </div>
          </div>
          <div className="p-4 sm:p-5">
            <div className="text-xs font-medium text-gray-500">Checking (Spendable)</div>
            <div className="text-2xl font-semibold text-gray-900 mt-1 tabular-nums">
              ${totalFamilyChecking.toFixed(2)}
            </div>
            <div className="text-xs text-gray-400 mt-0.5">Unallocated balance</div>
          </div>
          <div className="p-4 sm:p-5">
            <div className="text-xs font-medium text-gray-500">Sub-Accounts</div>
            <div className="text-2xl font-semibold text-gray-900 mt-1 tabular-nums">
              ${totalFamilySaved.toFixed(2)}
            </div>
            <div className="text-xs text-gray-400 mt-0.5">Earmarked in goals &amp; jars</div>
          </div>
        </div>
      )}

      {/* Kids Grid */}
      {kids.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-lg border border-gray-200 space-y-3">
          <p className="text-base font-semibold text-gray-900">No child accounts yet</p>
          <p className="text-sm text-gray-500 max-w-sm mx-auto">
            Create an account for each child to track balances, savings sub-accounts, and
            transactions.
          </p>
          <button
            onClick={() => setShowAddKidForm(true)}
            className="bg-slate-900 hover:bg-slate-800 text-white font-medium py-2 px-4 rounded-lg text-sm"
          >
            Add Child
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {kids.map((kid: any) => {
            const sub = subAccountStats[kid.id] || { count: 0, allocated: 0 }
            const total = Number(kid.total || 0)
            const checking = total - sub.allocated
            const pendingChores = pendingChoreCount[kid.id] || 0
            const isQuickOpen = quickTxKidId === kid.id

            return (
              <div
                key={kid.id}
                className="bg-white rounded-lg border border-gray-200 p-5 flex flex-col justify-between"
              >
                <div>
                  {/* Card Top */}
                  <div className="flex items-start justify-between gap-2 mb-4">
                    <div>
                      <Link
                        href={`/parent/kid/${kid.slug}`}
                        className="text-lg font-semibold text-gray-900 hover:underline"
                      >
                        {kid.name}
                      </Link>
                      <p className="text-xs text-gray-500 mt-0.5">
                        /{kid.slug} · {kid.public ? 'Public read-only' : 'Private'}
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="text-xl font-semibold text-gray-900 tabular-nums">
                        ${total.toFixed(2)}
                      </div>
                    </div>
                  </div>

                  {/* Breakdown */}
                  <div className="border-t border-gray-100 pt-3 pb-4 space-y-1.5 text-xs">
                    <div className="flex justify-between text-gray-600">
                      <span>Checking</span>
                      <span className="font-medium text-gray-900 tabular-nums">
                        ${checking.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between text-gray-600">
                      <span>
                        Sub-accounts ({sub.count})
                      </span>
                      <span className="font-medium text-gray-900 tabular-nums">
                        ${sub.allocated.toFixed(2)}
                      </span>
                    </div>
                    {kid.weeklyAllowance > 0 && (
                      <div className="flex justify-between text-gray-600">
                        <span>Weekly allowance</span>
                        <span className="font-medium text-gray-900 tabular-nums">
                          ${Number(kid.weeklyAllowance).toFixed(2)} / {kid.allowanceDay || 'wk'}
                        </span>
                      </div>
                    )}
                    {pendingChores > 0 && (
                      <div className="pt-1 text-amber-700 font-medium">
                        {pendingChores} chore{pendingChores === 1 ? '' : 's'} pending approval
                      </div>
                    )}
                  </div>

                  {/* Inline Quick Transaction Drawer */}
                  {isQuickOpen ? (
                    <form
                      onSubmit={(e) => handleQuickTransaction(e, kid)}
                      className="mb-4 p-3 rounded-lg bg-gray-50 border border-gray-200 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <div className="inline-flex p-0.5 bg-gray-200/70 rounded-md text-xs font-medium">
                          <button
                            type="button"
                            onClick={() => setQuickType('debit')}
                            className={`px-2.5 py-1 rounded ${
                              quickType === 'debit'
                                ? 'bg-white text-gray-900 shadow-sm'
                                : 'text-gray-600'
                            }`}
                          >
                            Spend
                          </button>
                          <button
                            type="button"
                            onClick={() => setQuickType('credit')}
                            className={`px-2.5 py-1 rounded ${
                              quickType === 'credit'
                                ? 'bg-white text-gray-900 shadow-sm'
                                : 'text-gray-600'
                            }`}
                          >
                            Deposit
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => setQuickTxKidId(null)}
                          className="text-xs text-gray-500 hover:text-gray-700"
                        >
                          Cancel
                        </button>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          placeholder="0.00"
                          value={quickAmount}
                          onChange={(e) => setQuickAmount(e.target.value)}
                          className="col-span-1 border border-gray-300 rounded-md px-2.5 py-1.5 text-sm bg-white tabular-nums"
                          required
                        />
                        <input
                          type="text"
                          placeholder="Description"
                          value={quickDesc}
                          onChange={(e) => setQuickDesc(e.target.value)}
                          className="col-span-2 border border-gray-300 rounded-md px-2.5 py-1.5 text-sm bg-white"
                          required
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={quickSaving}
                        className="w-full py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium disabled:opacity-50"
                      >
                        {quickSaving
                          ? 'Saving...'
                          : quickType === 'credit'
                          ? 'Add Deposit'
                          : 'Record Spend'}
                      </button>
                    </form>
                  ) : (
                    <div className="grid grid-cols-2 gap-2 mb-3">
                      <button
                        type="button"
                        onClick={() => {
                          setQuickTxKidId(kid.id)
                          setQuickType('debit')
                          setQuickAmount('')
                          setQuickDesc('')
                        }}
                        className="py-1.5 px-3 rounded-md bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 font-medium text-xs transition-colors"
                      >
                        Spend
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setQuickTxKidId(kid.id)
                          setQuickType('credit')
                          setQuickAmount('')
                          setQuickDesc('')
                        }}
                        className="py-1.5 px-3 rounded-md bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 font-medium text-xs transition-colors"
                      >
                        Deposit
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 pt-3 border-t border-gray-100">
                  <Link
                    href={`/parent/kid/${kid.slug}`}
                    className="text-center py-2 px-3 rounded-md bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs transition-colors"
                  >
                    Open Ledger
                  </Link>
                  <Link
                    href={`/${kid.slug}`}
                    className="text-center py-2 px-3 rounded-md bg-white hover:bg-gray-50 border border-gray-200 text-gray-700 font-medium text-xs transition-colors"
                  >
                    Kid View
                  </Link>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {showAddKidForm && (
        <AddKidForm
          userId={user.uid}
          userEmail={user.email}
          onClose={() => setShowAddKidForm(false)}
          onSuccess={() => fetchKids(user.uid, user.email || '')}
        />
      )}
    </div>
  )
}

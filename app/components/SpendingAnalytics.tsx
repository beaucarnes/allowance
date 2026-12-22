'use client'

import { useState, useEffect } from 'react'
import { db } from '../lib/firebase'
import { collection, query, orderBy, limit, onSnapshot } from 'firebase/firestore'

interface SpendingAnalyticsProps {
  kidId: string
  kidName: string
}

interface RawTx {
  id: string
  amount: number
  description: string
  date: Date
  parentName?: string
}

export default function SpendingAnalytics({ kidId, kidName }: SpendingAnalyticsProps) {
  const [txs, setTxs] = useState<RawTx[]>([])

  useEffect(() => {
    const q = query(
      collection(db, 'kids', kidId, 'transactions'),
      orderBy('date', 'desc'),
      limit(100)
    )
    const unsub = onSnapshot(q, (snap) => {
      const list = snap.docs.map((d) => {
        const data = d.data()
        return {
          id: d.id,
          amount: Number(data.amount || 0),
          description: data.description || '',
          date: data.date?.toDate ? data.date.toDate() : new Date(),
          parentName: data.parentName || '',
        }
      })
      setTxs(list)
    })
    return () => unsub()
  }, [kidId])

  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
  const recentTxs = txs.filter((t) => t.date >= thirtyDaysAgo)

  const recentEarned = recentTxs
    .filter((t) => t.amount > 0)
    .reduce((sum, t) => sum + t.amount, 0)
  const recentSpent = recentTxs
    .filter((t) => t.amount < 0)
    .reduce((sum, t) => sum + Math.abs(t.amount), 0)
  const savingsRate =
    recentEarned > 0
      ? Math.max(0, Math.min(100, Math.round(((recentEarned - recentSpent) / recentEarned) * 100)))
      : 0

  const handleExportCsv = () => {
    if (txs.length === 0) return
    const header = ['Date', 'Type', 'Amount', 'Description', 'Recorded By']
    const rows = txs.map((t) => [
      t.date.toISOString().split('T')[0],
      t.amount >= 0 ? 'Credit' : 'Debit',
      t.amount.toFixed(2),
      `"${(t.description || '').replace(/"/g, '""')}"`,
      `"${(t.parentName || '').replace(/"/g, '""')}"`,
    ])
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${kidName.toLowerCase().replace(/[^a-z0-9]/g, '')}-allowance-ledger.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
      <div className="px-5 py-3 border-b border-gray-200 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-900">30-Day Summary</h3>
        {txs.length > 0 && (
          <button
            onClick={handleExportCsv}
            className="text-xs font-medium text-gray-600 hover:text-gray-900"
          >
            Export CSV ({txs.length})
          </button>
        )}
      </div>

      <div className="grid grid-cols-3 divide-x divide-gray-100">
        <div className="p-4">
          <div className="text-xs text-gray-500">Deposited</div>
          <div className="text-base font-semibold text-emerald-700 mt-0.5 tabular-nums">
            +${recentEarned.toFixed(2)}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-gray-500">Spent</div>
          <div className="text-base font-semibold text-red-700 mt-0.5 tabular-nums">
            -${recentSpent.toFixed(2)}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-gray-500">Saved</div>
          <div className="text-base font-semibold text-gray-900 mt-0.5 tabular-nums">
            {savingsRate}%
          </div>
        </div>
      </div>
    </div>
  )
}

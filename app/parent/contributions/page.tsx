'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { auth, db } from '../../lib/firebase'
import { collection, query, where, getDocs } from 'firebase/firestore'
import Link from 'next/link'

interface Contribution {
  id: string;
  amount: number;
  description: string;
  date: Date;
  kidName: string;
  parentName: string;
}

interface ParentTotal {
  parentName: string;
  total: number;
}

export default function Contributions() {
  const [user, setUser] = useState<any>(null)
  const [contributions, setContributions] = useState<Contribution[]>([])
  const [kids, setKids] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth())
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear())
  const [parentTotals, setParentTotals] = useState<ParentTotal[]>([])
  const router = useRouter()

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ]

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      setUser(user)
      if (user) {
        fetchKids(user.uid, user.email || '')
      } else {
        // Not logged in, redirect to parent dashboard
        router.push('/parent')
      }
    })

    return () => unsubscribe()
  }, [router])

  useEffect(() => {
    if (kids.length > 0) {
      fetchContributions()
    }
  }, [kids, selectedMonth, selectedYear])

  const fetchKids = async (parentId: string, email: string) => {
    try {
      // Query for kids where user is the parent
      const parentKidsQuery = query(
        collection(db, 'kids'), 
        where('parentId', '==', parentId)
      )
      const parentKidsSnapshot = await getDocs(parentKidsQuery)
      const parentKids = parentKidsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))

      // Query for kids shared with the user
      const sharedKidsQuery = query(
        collection(db, 'kids'),
        where('sharedWith', 'array-contains', email)
      )
      const sharedKidsSnapshot = await getDocs(sharedKidsQuery)
      const sharedKids = sharedKidsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))

      // Combine and deduplicate the results
      const allKids = [...parentKids, ...sharedKids]
      const uniqueKids = Array.from(new Map(allKids.map(kid => [kid.id, kid])).values())
      
      setKids(uniqueKids)
    } catch (error) {
      console.error('Error fetching kids:', error)
    }
  }

  const fetchContributions = async () => {
    setLoading(true)
    try {
      const allContributions: Contribution[] = []
      const allCredits: Contribution[] = []
      
      // Get start and end date for the selected month
      const startDate = new Date(selectedYear, selectedMonth, 1)
      const endDate = new Date(selectedYear, selectedMonth + 1, 0, 23, 59, 59, 999)
      
      console.log('Date range:', { 
        startDate: startDate.toISOString(), 
        endDate: endDate.toISOString(),
        selectedMonth,
        selectedYear
      })
      
      for (const kid of kids) {
        console.log('Processing kid:', kid.name, kid.id)
        
        // Get all transactions for this kid
        const transactionsRef = collection(db, 'kids', kid.id, 'transactions')
        const snapshot = await getDocs(transactionsRef)
        
        console.log('Found total transactions:', snapshot.size)
        
        // Filter client-side for debits in date range
        const kidContributions = snapshot.docs
          .map(doc => {
            const data = doc.data()
            
            // Skip if not a debit (negative amount)
            if (!data.amount || data.amount >= 0) {
              return null
            }
            
            // Skip if no date
            if (!data.date) {
              return null
            }
            
            const txDate = data.date.toDate()
            
            // Skip if outside date range
            if (txDate < startDate || txDate > endDate) {
              return null
            }
            
            return {
              id: doc.id,
              amount: Math.abs(data.amount), // Convert negative to positive for display
              description: data.description || 'No description',
              date: txDate,
              kidName: kid.name,
              parentName: data.parentName || 'Unknown Parent'
            }
          })
          .filter(Boolean) as Contribution[] // Remove null items
        
        // Filter client-side for credits in date range (excluding weekly allowance)
        const kidCredits = snapshot.docs
          .map(doc => {
            const data = doc.data()
            
            // Skip if not a credit (positive amount)
            if (!data.amount || data.amount <= 0) {
              return null
            }
            
            // Skip if no date
            if (!data.date) {
              return null
            }
            
            const txDate = data.date.toDate()
            
            // Skip if outside date range
            if (txDate < startDate || txDate > endDate) {
              return null
            }
            
            const description = data.description || ''
            const lowerDesc = description.toLowerCase()
            if (lowerDesc.includes('weekly allowance') || 
                lowerDesc.includes('allowance') ||
                lowerDesc.includes('[interest]') ||
                lowerDesc.includes('[chore]') ||
                data.category === 'allowance' ||
                data.category === 'interest' ||
                data.category === 'chore') {
              return null
            }
            
            return {
              id: doc.id,
              amount: data.amount, // Keep positive for credits
              description: data.description || 'No description',
              date: txDate,
              kidName: kid.name,
              parentName: data.parentName || 'Unknown Parent'
            }
          })
          .filter(Boolean) as Contribution[] // Remove null items
        
        console.log('Filtered debit contributions for kid:', kidContributions.length)
        console.log('Filtered credit contributions for kid:', kidCredits.length)
        allContributions.push(...kidContributions)
        allCredits.push(...kidCredits)
      }
      
      console.log('Total contributions found:', allContributions.length)
      console.log('Total credits found:', allCredits.length)
      
      // Sort by date descending
      allContributions.sort((a, b) => b.date.getTime() - a.date.getTime())
      
      setContributions(allContributions)
      
      // Calculate parent totals (debits minus credits)
      const totals: {[key: string]: number} = {}
      
      allContributions.forEach(contribution => {
        const { parentName, amount } = contribution
        totals[parentName] = (totals[parentName] || 0) + amount
      })
      
      allCredits.forEach(credit => {
        const { parentName, amount } = credit
        totals[parentName] = (totals[parentName] || 0) - amount
      })
      
      const parentTotalsList: ParentTotal[] = Object.entries(totals).map(([parentName, total]) => ({
        parentName,
        total
      }))
      
      // Sort by total descending
      parentTotalsList.sort((a, b) => b.total - a.total)
      
      setParentTotals(parentTotalsList)
      setLoading(false)
    } catch (error) {
      console.error('Error fetching contributions:', error)
      setLoading(false)
    }
  }
  
  const handleMonthChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSelectedMonth(parseInt(e.target.value))
  }
  
  const handleYearChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSelectedYear(parseInt(e.target.value))
  }
  
  if (!user) {
    return (
      <div className="py-12 text-center text-sm text-gray-500">
        Loading...
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900 tracking-tight">
            Parent Contributions
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Monthly debit transactions across all children, minus cash deposits.
          </p>
        </div>
        <Link
          href="/parent"
          className="bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 font-medium py-2 px-3.5 rounded-md text-xs transition-colors self-start sm:self-auto"
        >
          Back to Accounts
        </Link>
      </div>

      {/* Period Selector */}
      <div className="bg-white p-4 sm:p-5 rounded-lg border border-gray-200">
        <div className="flex flex-wrap gap-4 items-end">
          <div>
            <label
              htmlFor="month"
              className="block text-xs font-medium text-gray-600 mb-1"
            >
              Month
            </label>
            <select
              id="month"
              value={selectedMonth}
              onChange={handleMonthChange}
              className="border border-gray-300 rounded-md px-3 py-1.5 text-sm bg-white text-gray-900 focus:outline-none focus:ring-1 focus:ring-slate-900 focus:border-slate-900"
            >
              {monthNames.map((month, index) => (
                <option key={index} value={index}>
                  {month}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="year"
              className="block text-xs font-medium text-gray-600 mb-1"
            >
              Year
            </label>
            <select
              id="year"
              value={selectedYear}
              onChange={handleYearChange}
              className="border border-gray-300 rounded-md px-3 py-1.5 text-sm bg-white text-gray-900 tabular-nums focus:outline-none focus:ring-1 focus:ring-slate-900 focus:border-slate-900"
            >
              {Array.from({ length: 5 }, (_, i) => {
                const year = new Date().getFullYear() - i
                return (
                  <option key={year} value={year}>
                    {year}
                  </option>
                )
              })}
            </select>
          </div>
        </div>
      </div>

      {/* Parent Totals */}
      <div className="bg-white p-5 rounded-lg border border-gray-200 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-gray-900">
            Parent Totals · {monthNames[selectedMonth]} {selectedYear}
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Net amount paid out per parent after subtracting cash deposits.
          </p>
        </div>

        {parentTotals.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {parentTotals.map((parent) => (
              <div
                key={parent.parentName}
                className="p-4 rounded-lg border border-gray-200 bg-gray-50/60"
              >
                <p className="text-xs font-medium text-gray-500">{parent.parentName}</p>
                <p className="text-xl font-semibold text-gray-900 mt-1 tabular-nums">
                  ${parent.total.toFixed(2)}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-gray-500">No contributions found for this month.</p>
        )}
      </div>

      {/* Contributions Table */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-gray-900">Contributions Detail</h2>
          <span className="text-xs text-gray-500 tabular-nums">
            {contributions.length} {contributions.length === 1 ? 'entry' : 'entries'}
          </span>
        </div>

        {loading ? (
          <div className="text-center py-10 text-sm text-gray-500">
            Loading contributions...
          </div>
        ) : contributions.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50/70 text-xs font-medium text-gray-500">
                  <th className="px-5 py-2.5 text-left">Date</th>
                  <th className="px-5 py-2.5 text-left">Description</th>
                  <th className="px-5 py-2.5 text-left">Child</th>
                  <th className="px-5 py-2.5 text-left">Parent</th>
                  <th className="px-5 py-2.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {contributions.map((contribution) => (
                  <tr key={contribution.id} className="hover:bg-gray-50/60 transition-colors">
                    <td className="px-5 py-3 text-gray-500 whitespace-nowrap tabular-nums">
                      {contribution.date.toLocaleDateString()}
                    </td>
                    <td className="px-5 py-3 text-gray-900 font-medium">
                      {contribution.description}
                    </td>
                    <td className="px-5 py-3 text-gray-600 whitespace-nowrap">
                      {contribution.kidName}
                    </td>
                    <td className="px-5 py-3 text-gray-600 whitespace-nowrap">
                      {contribution.parentName}
                    </td>
                    <td className="px-5 py-3 text-right font-medium text-gray-900 whitespace-nowrap tabular-nums">
                      ${contribution.amount.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-10">
            <p className="text-sm text-gray-500">
              No contributions found for {monthNames[selectedMonth]} {selectedYear}.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
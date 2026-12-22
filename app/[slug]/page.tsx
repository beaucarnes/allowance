export const dynamic = 'force-dynamic'
export const revalidate = 0

import { cookies } from 'next/headers'
import { getAdminAuth, getAdminFirestore } from '@/app/lib/firebase-admin-app'
import { notFound, redirect } from 'next/navigation'
import TransactionsList from '../components/TransactionsList'
import KidsSubAccountsView from '../components/KidsSubAccountsView'
import KidsBankTools from '../components/KidsBankTools'
import Link from 'next/link'

interface KidData {
  id: string
  name: string
  total: number
  parentId: string
  sharedWith: string[]
  public?: boolean
  slug: string
  allowKidSubaccountTransfers?: boolean
  weeklyAllowance?: number
  allowanceDay?: string
}

async function verifySession() {
  const cookieStore = cookies()
  const session = cookieStore.get('session')

  if (!session) {
    return null
  }

  try {
    const auth = getAdminAuth()
    const decodedClaims = await auth.verifySessionCookie(session.value, true)
    return {
      uid: decodedClaims.uid,
      email: decodedClaims.email || decodedClaims.firebase?.identities?.['google.com']?.[0],
    }
  } catch (error) {
    console.error('Session verification error:', error)
    return null
  }
}

async function getKidDataBySlug(slug: string): Promise<KidData | null> {
  const db = getAdminFirestore()
  const kidsSnapshot = await db.collection('kids').where('slug', '==', slug).get()

  if (kidsSnapshot.empty) {
    return null
  }

  const kid = kidsSnapshot.docs[0]
  return { id: kid.id, ...kid.data() } as KidData
}

export default async function KidPage({ params }: { params: { slug: string } }) {
  const kid = await getKidDataBySlug(params.slug)
  if (!kid) {
    notFound()
  }

  const user = await verifySession()
  const hasAccess = Boolean(
    user &&
      (kid.parentId === user.uid ||
        (Array.isArray(kid.sharedWith) && kid.sharedWith.includes(user.email)))
  )

  if (!kid.public && !hasAccess) {
    redirect('/access-denied')
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white rounded-lg border border-gray-200 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">{kid.name}</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Total balance: <span className="font-semibold text-gray-900 tabular-nums">${Number(kid.total || 0).toFixed(2)}</span>
            {kid.weeklyAllowance && kid.weeklyAllowance > 0
              ? ` · $${Number(kid.weeklyAllowance).toFixed(2)} every ${kid.allowanceDay || 'Sunday'}`
              : ''}
          </p>
        </div>

        {hasAccess && (
          <Link
            href={`/parent/kid/${kid.slug}`}
            className="bg-slate-900 hover:bg-slate-800 text-white font-medium px-3.5 py-2 rounded-md text-xs self-start sm:self-auto"
          >
            Manage in Parent Mode
          </Link>
        )}
      </div>

      {/* Style 2 Two-Column Grid: Ledger History Left, Sub-Accounts & Chores Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 bg-white rounded-lg border border-gray-200 overflow-hidden">
          <TransactionsList
            kidId={kid.id}
            showActions={false}
            isPublic={true}
            initialTransactions={[]}
          />
        </div>

        <div className="lg:col-span-4 space-y-5">
          <KidsSubAccountsView
            kidId={kid.id}
            kidName={kid.name}
            allowTransfers={Boolean(hasAccess && kid.allowKidSubaccountTransfers !== false)}
          />

          <KidsBankTools kidId={kid.id} kidName={kid.name} canEdit={hasAccess} />
        </div>
      </div>
    </div>
  )
}

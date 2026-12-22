import { cookies } from 'next/headers'
import { getAdminAuth } from '@/app/lib/firebase-admin-app'
import { getFirestore } from 'firebase-admin/firestore'
import { notFound, redirect } from 'next/navigation'
import TransactionsList from '../../../components/TransactionsList'
import AddTransaction from '../../../components/AddTransaction'
import SubAccountsManager from '../../../components/SubAccountsManager'
import ParentBankTools from '../../../components/ParentBankTools'
import SpendingAnalytics from '../../../components/SpendingAnalytics'
import Link from 'next/link'

interface KidData {
  id: string
  name: string
  total: number
  parentId: string
  sharedWith: string[]
  public?: boolean
  slug: string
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
  const db = getFirestore()
  const kidsSnapshot = await db.collection('kids').where('slug', '==', slug).get()

  if (kidsSnapshot.empty) {
    return null
  }

  const kid = kidsSnapshot.docs[0]
  return { id: kid.id, ...kid.data() } as KidData
}

async function getAllKidsForParent(uid: string, email?: string): Promise<KidData[]> {
  try {
    const db = getFirestore()
    const ownedSnap = await db.collection('kids').where('parentId', '==', uid).get()
    const map = new Map<string, KidData>()
    ownedSnap.docs.forEach((d) => map.set(d.id, { id: d.id, ...d.data() } as KidData))

    if (email) {
      const sharedSnap = await db
        .collection('kids')
        .where('sharedWith', 'array-contains', email)
        .get()
      sharedSnap.docs.forEach((d) => map.set(d.id, { id: d.id, ...d.data() } as KidData))
    }

    return Array.from(map.values())
  } catch {
    return []
  }
}

export default async function KidPage({ params }: { params: { slug: string } }) {
  const user = await verifySession()
  if (!user) {
    redirect('/parent')
  }

  const [kid, siblings] = await Promise.all([
    getKidDataBySlug(params.slug),
    getAllKidsForParent(user.uid, user.email),
  ])

  if (!kid) {
    notFound()
  }

  const hasAccess =
    kid.parentId === user.uid ||
    (Array.isArray(kid.sharedWith) && kid.sharedWith.includes(user.email))

  if (!hasAccess) {
    redirect('/access-denied')
  }

  return (
    <div className="space-y-5">
      {/* Style 2 Top Bar: Sibling Switcher Tabs + Actions */}
      <div className="bg-white rounded-lg border border-gray-200 px-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-5 overflow-x-auto">
          {siblings.length > 0 ? (
            siblings.map((sib) => {
              const active = sib.slug === kid.slug
              return (
                <Link
                  key={sib.id}
                  href={`/parent/kid/${sib.slug}`}
                  className={`py-3.5 text-sm whitespace-nowrap border-b-2 transition-colors tabular-nums ${
                    active
                      ? 'border-slate-900 font-semibold text-gray-900'
                      : 'border-transparent font-medium text-gray-500 hover:text-gray-800'
                  }`}
                >
                  {sib.name}{' '}
                  <span className={active ? 'text-gray-900' : 'text-gray-400'}>
                    ${Number(sib.total || 0).toFixed(2)}
                  </span>
                </Link>
              )
            })
          ) : (
            <span className="py-3.5 text-sm font-semibold text-gray-900 border-b-2 border-slate-900 tabular-nums">
              {kid.name} ${Number(kid.total || 0).toFixed(2)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 pb-3 sm:pb-0 text-xs font-medium">
          <Link
            href={`/${kid.slug}`}
            className="text-gray-600 hover:text-gray-900 transition-colors"
          >
            Kid View (/{kid.slug})
          </Link>
          {kid.parentId === user.uid && (
            <Link
              href={`/parent/kid/${kid.slug}/settings`}
              className="text-gray-600 hover:text-gray-900 transition-colors"
            >
              Settings
            </Link>
          )}
        </div>
      </div>

      {/* #1 Top Full-Width New Transaction Bar */}
      <AddTransaction
        kidId={kid.id}
        kidName={kid.name}
        weeklyAllowance={kid.weeklyAllowance || 0}
      />

      {/* #2 Style 2 Two-Column Grid: Ledger History Left, Sub-Accounts & Bank Tools Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column (8 cols): Ledger History + 30-Day Snapshot */}
        <div className="lg:col-span-8 space-y-5">
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            <TransactionsList kidId={kid.id} showActions={true} initialTransactions={[]} />
          </div>

          <SpendingAnalytics kidId={kid.id} kidName={kid.name} />
        </div>

        {/* Right Column (4 cols): Sub-Accounts + Allowance/Interest/Chores */}
        <div className="lg:col-span-4 space-y-5">
          <SubAccountsManager
            kidId={kid.id}
            kidName={kid.name}
            weeklyAllowance={kid.weeklyAllowance || 0}
          />

          <ParentBankTools
            kidId={kid.id}
            kidName={kid.name}
            weeklyAllowance={kid.weeklyAllowance || 0}
            allowanceDay={kid.allowanceDay || 'Sunday'}
          />
        </div>
      </div>
    </div>
  )
}

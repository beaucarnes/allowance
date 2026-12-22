import { cookies } from 'next/headers'
import { getAdminAuth } from '@/app/lib/firebase-admin-app'
import { getFirestore } from 'firebase-admin/firestore'
import { redirect } from 'next/navigation'
import Link from 'next/link'

export const dynamic = 'force-dynamic'
export const revalidate = 0

// Add cache control headers
export async function generateMetadata() {
  return {
    headers: {
      'Cache-Control': 'no-store, must-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0',
    },
  }
}

interface KidData {
  id: string;
  name: string;
  total: number;
  slug: string;
  parentId: string;
  sharedWith: string[];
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

async function getUserKids(userId: string, email: string): Promise<KidData[]> {
  const db = getFirestore()
  
  // Get kids where user is the parent
  const parentKidsSnapshot = await db.collection('kids')
    .where('parentId', '==', userId)
    .get()

  // Get kids shared with the user
  const sharedKidsSnapshot = await db.collection('kids')
    .where('sharedWith', 'array-contains', email)
    .get()

  // Combine and deduplicate results
  const allKids = [
    ...parentKidsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })),
    ...sharedKidsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))
  ]

  return Array.from(new Map(allKids.map(kid => [kid.id, kid])).values()) as KidData[]
}

export default async function KidsPage() {
  const user = await verifySession()
  if (!user) {
    redirect('/parent')  // Redirect to login if not authenticated
  }

  const kids = await getUserKids(user.uid, user.email)

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900 tracking-tight">
            Kid Views
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Open any child&apos;s balance and savings dashboard.
          </p>
        </div>
        <Link
          href="/parent"
          className="bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 font-medium py-2 px-3.5 rounded-md text-xs transition-colors self-start sm:self-auto"
        >
          Parent Accounts
        </Link>
      </div>

      {kids.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {kids.map((kid) => (
            <Link
              href={`/${kid.slug}`}
              key={kid.id}
              className="block p-5 bg-white rounded-lg border border-gray-200 hover:border-gray-300 transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-gray-900">{kid.name}</h2>
                  <p className="text-xs text-gray-500 mt-0.5">
                    /{kid.slug} · {kid.parentId === user.uid ? 'Owner' : 'Shared access'}
                  </p>
                </div>
                <div className="text-lg font-semibold text-gray-900 tabular-nums">
                  ${Number(kid.total || 0).toFixed(2)}
                </div>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="text-center py-12 bg-white rounded-lg border border-gray-200 space-y-3">
          <p className="text-base font-semibold text-gray-900">No child accounts found</p>
          <p className="text-sm text-gray-500">
            Add a child from the Parent Dashboard to create their link.
          </p>
          <Link
            href="/parent"
            className="inline-block bg-slate-900 hover:bg-slate-800 text-white font-medium py-2 px-4 rounded-md text-xs transition-colors"
          >
            Go to Parent Accounts
          </Link>
        </div>
      )}
    </div>
  )
}


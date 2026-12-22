import Link from 'next/link'

export default function HelpPage() {
  return (
    <div className="max-w-3xl mx-auto py-6 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900 tracking-tight">Guide</h1>
        <p className="text-sm text-gray-500 mt-1">
          How to set up accounts, sub-accounts, weekly allowance, and the API.
        </p>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 divide-y divide-gray-200 text-sm text-gray-600">
        <section className="p-5 space-y-2">
          <h2 className="font-semibold text-gray-900">1. Accounts &amp; Kid Links</h2>
          <p>
            Sign in with Google from the Parent Dashboard and add each child with a short URL slug
            (for example <code className="bg-gray-100 px-1.5 py-0.5 rounded text-xs">/judah</code>
            ). Public kid links are strictly read-only so anyone can view balances without being
            able to make changes.
          </p>
        </section>

        <section className="p-5 space-y-2">
          <h2 className="font-semibold text-gray-900">2. Sub-Accounts &amp; Auto-Split</h2>
          <p>
            Each child&apos;s total balance is divided into <strong>Checking</strong> (unallocated
            spending money) and <strong>Sub-Accounts</strong> (target goals like a bike or ongoing
            buckets like savings and giving). Set an optional auto-split percentage on any
            sub-account to automatically route part of each deposit.
          </p>
        </section>

        <section className="p-5 space-y-2">
          <h2 className="font-semibold text-gray-900">3. Weekly Allowance, Interest &amp; Chores</h2>
          <p>
            Configure weekly allowance in a child&apos;s Settings page, enable monthly parent-paid
            interest from the right sidebar, or post one-time/recurring chores that pay into the
            ledger in one click.
          </p>
        </section>

        <section className="p-5 space-y-2">
          <h2 className="font-semibold text-gray-900">4. Contributions &amp; AI Bot API</h2>
          <p>
            Use{' '}
            <Link href="/parent/contributions" className="text-gray-900 underline">
              Contributions
            </Link>{' '}
            to reconcile which parent paid for purchases each month, and visit{' '}
            <Link href="/parent/ai-bot" className="text-gray-900 underline">
              API
            </Link>{' '}
            to generate a personal Bearer token for Grokbot, Siri Shortcuts, or custom scripts.
          </p>
        </section>
      </div>
    </div>
  )
}

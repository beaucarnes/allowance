import Link from 'next/link'

export default function Home() {
  return (
    <div className="space-y-12 py-4 sm:py-8">
      {/* Hero */}
      <section className="max-w-2xl space-y-5">
        <h1 className="text-3xl sm:text-4xl font-semibold text-gray-900 tracking-tight leading-tight">
          A simple allowance ledger for parents acting as the family bank.
        </h1>
        <p className="text-base text-gray-600 leading-relaxed">
          Track balances, divide money into savings sub-accounts, pay weekly allowance or monthly
          interest, and log purchases from your phone or AI assistant — without debit card fees or
          bank accounts.
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Link
            href="/parent"
            className="bg-slate-900 hover:bg-slate-800 text-white font-medium py-2.5 px-5 rounded-lg text-sm transition-colors"
          >
            Open parent dashboard
          </Link>
          <Link
            href="/pricing"
            className="bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 font-medium py-2.5 px-5 rounded-lg text-sm transition-colors"
          >
            Pricing — Free or $2.99/mo
          </Link>
        </div>
      </section>

      {/* Clean Product Preview matching Style 2 */}
      <section className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="border-b border-gray-200 px-5 py-3 flex items-center justify-between bg-gray-50/50">
          <div className="flex items-center gap-5 text-sm">
            <span className="font-semibold text-gray-900 border-b-2 border-slate-900 pb-3 -mb-3 tabular-nums">
              Judah $64.50
            </span>
            <span className="font-medium text-gray-500 tabular-nums">Beau $42.00</span>
          </div>
          <span className="text-xs text-gray-500">Example account</span>
        </div>

        <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Ledger Table */}
          <div className="lg:col-span-8 border border-gray-200 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
              <span className="text-sm font-semibold text-gray-900">Ledger History</span>
              <span className="text-xs text-gray-400">Recent entries</span>
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-xs text-gray-500 bg-gray-50/60">
                  <th className="text-left font-medium py-2 px-4">Date</th>
                  <th className="text-left font-medium py-2 px-4">Description</th>
                  <th className="text-right font-medium py-2 px-4">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                <tr>
                  <td className="py-2.5 px-4 text-gray-500 whitespace-nowrap">Nov 24</td>
                  <td className="py-2.5 px-4 text-gray-900">Weekly Allowance</td>
                  <td className="py-2.5 px-4 text-right font-medium text-emerald-700 tabular-nums">
                    +$5.00
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 text-gray-500 whitespace-nowrap">Nov 22</td>
                  <td className="py-2.5 px-4 text-gray-900">LEGO Minifigure</td>
                  <td className="py-2.5 px-4 text-right font-medium text-red-700 tabular-nums">
                    -$6.50
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 text-gray-500 whitespace-nowrap">Nov 18</td>
                  <td className="py-2.5 px-4 text-gray-900">Lawn Chores</td>
                  <td className="py-2.5 px-4 text-right font-medium text-emerald-700 tabular-nums">
                    +$10.00
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 text-gray-500 whitespace-nowrap">Nov 15</td>
                  <td className="py-2.5 px-4 text-gray-900">Book Fair</td>
                  <td className="py-2.5 px-4 text-right font-medium text-red-700 tabular-nums">
                    -$12.00
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Right: Sub-Accounts Sidebar */}
          <div className="lg:col-span-4 space-y-4">
            <div className="border border-gray-200 rounded-lg divide-y divide-gray-100">
              <div className="px-4 py-3 text-sm font-semibold text-gray-900">Sub-Accounts</div>
              <div className="px-4 py-3 flex items-center justify-between text-sm">
                <span className="text-gray-700">Checking</span>
                <span className="font-semibold text-gray-900 tabular-nums">$44.50</span>
              </div>
              <div className="px-4 py-3 space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-900 font-medium">Bike Fund</span>
                  <span className="text-xs text-gray-600 tabular-nums">$15.00 / $100.00</span>
                </div>
                <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                  <div className="h-full bg-slate-900 rounded-full" style={{ width: '15%' }} />
                </div>
              </div>
              <div className="px-4 py-3 flex items-center justify-between text-sm">
                <span className="text-gray-900 font-medium">Giving</span>
                <span className="text-gray-900 font-medium tabular-nums">$5.00</span>
              </div>
            </div>

            <div className="border border-gray-200 rounded-lg px-4 py-3 flex items-center justify-between text-sm">
              <div>
                <div className="font-medium text-gray-900">Weekly Allowance</div>
                <div className="text-xs text-gray-500">Every Sunday</div>
              </div>
              <span className="font-semibold text-gray-900 tabular-nums">$5.00</span>
            </div>
          </div>
        </div>
      </section>

      {/* Straightforward Feature List */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6 border-t border-gray-200 pt-10">
        <div className="space-y-1.5">
          <h2 className="text-sm font-semibold text-gray-900">Sub-accounts &amp; savings goals</h2>
          <p className="text-sm text-gray-600 leading-relaxed">
            Split each child&apos;s balance between everyday checking, ongoing buckets (savings,
            giving), and target goals with optional auto-split rules.
          </p>
        </div>
        <div className="space-y-1.5">
          <h2 className="text-sm font-semibold text-gray-900">Allowance, chores &amp; interest</h2>
          <p className="text-sm text-gray-600 leading-relaxed">
            Pay weekly allowance in one click, post chore bounties, or set a monthly parent interest
            rate to reward saving.
          </p>
        </div>
        <div className="space-y-1.5">
          <h2 className="text-sm font-semibold text-gray-900">Read-only kid links &amp; API</h2>
          <p className="text-sm text-gray-600 leading-relaxed">
            Give each child a bookmarkable read-only link, share access with co-parents, or connect
            an AI assistant using a personal Bearer API token.
          </p>
        </div>
      </section>

      {/* Simple Footer */}
      <footer className="border-t border-gray-200 pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-gray-500">
        <div>
          Built by{' '}
          <a
            href="https://github.com/beaucarnes"
            target="_blank"
            rel="noopener noreferrer"
            className="text-gray-700 hover:text-gray-900 underline"
          >
            Beau Carnes
          </a>
        </div>
        <div className="flex items-center gap-4">
          <Link href="/parent" className="hover:text-gray-900">
            Parent Dashboard
          </Link>
          <Link href="/pricing" className="hover:text-gray-900">
            Pricing
          </Link>
          <Link href="/help" className="hover:text-gray-900">
            Guide
          </Link>
          <Link href="/parent/ai-bot" className="hover:text-gray-900">
            API
          </Link>
        </div>
      </footer>
    </div>
  )
}

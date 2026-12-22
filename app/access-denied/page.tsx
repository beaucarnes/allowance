export default function AccessDenied() {
  const currentPath = typeof window !== 'undefined' ? window.location.pathname : ''

  return (
    <div className="max-w-sm mx-auto my-16 bg-white p-7 rounded-lg border border-gray-200 text-center space-y-4">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold text-gray-900">Access Denied</h1>
        <p className="text-sm text-gray-500">
          This account page is private. Sign in with an authorized parent account to view it.
        </p>
      </div>
      <a
        href={`/parent?redirect=${currentPath}`}
        className="inline-block w-full bg-slate-900 hover:bg-slate-800 text-white font-medium py-2.5 px-4 rounded-lg text-sm transition-colors"
      >
        Sign in
      </a>
    </div>
  )
}
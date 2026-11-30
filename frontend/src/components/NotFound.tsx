import { Link } from 'react-router'
import { useTitle } from '@/lib/utils'

/** A plain page for an unknown address or a deleted record. */
export function NotFound({
  message = "This page doesn't exist.",
  to = '/',
  linkLabel = 'Go to the dashboard',
}: {
  message?: string
  to?: string
  linkLabel?: string
}) {
  useTitle('Not found')
  return (
    <div className="panel mx-auto mt-16 max-w-lg text-center">
      <h1 className="text-[20px] font-semibold">{message}</h1>
      <p className="mt-3">
        <Link to={to}>{linkLabel}</Link>
      </p>
    </div>
  )
}

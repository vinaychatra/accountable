import { Skeleton } from '@/components/ui/skeleton'
import { useTitle } from '@/lib/utils'
import { useDashboard } from './api'
import { ClosedLegend, DealsClosedChart } from './DealsClosedChart'
import { FollowUps } from './FollowUps'
import { Funnel } from './Funnel'
import { Hero } from './Hero'
import { RecentActivity } from './RecentActivity'

/** How sales are going at a glance (the chosen mockup B). */
export function DashboardPage() {
  useTitle('Dashboard')
  const { data: dashboard } = useDashboard()
  if (!dashboard) return <DashboardSkeleton />

  return (
    <div>
      <h1 className="sr-only">Dashboard</h1>
      <Hero dashboard={dashboard} />
      <div className="mt-5 grid grid-cols-[1.1fr_0.9fr_1.1fr] gap-5">
        <section className="panel flex flex-col" aria-labelledby="funnel-title">
          <div className="mb-3.5 flex items-baseline justify-between gap-3">
            <h2 id="funnel-title" className="text-[16px] font-semibold">
              Sales funnel
            </h2>
            <p className="text-[13px] text-muted">Value that reached each stage</p>
          </div>
          <Funnel steps={dashboard.funnel} />
        </section>
        <section className="panel flex flex-col" aria-labelledby="closed-title">
          <div className="mb-3.5 flex items-baseline justify-between gap-3">
            <h2 id="closed-title" className="text-[16px] font-semibold">
              Deals closed
            </h2>
            <ClosedLegend />
          </div>
          <DealsClosedChart months={dashboard.months} />
        </section>
        <FollowUps followUps={dashboard.follow_ups} />
      </div>
      <div className="mt-5">
        <RecentActivity entries={dashboard.recent} />
      </div>
    </div>
  )
}

function DashboardSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-[380px] rounded-hero" />
      <div className="grid grid-cols-3 gap-5">
        <Skeleton className="h-80 rounded-panel" />
        <Skeleton className="h-80 rounded-panel" />
        <Skeleton className="h-80 rounded-panel" />
      </div>
    </div>
  )
}

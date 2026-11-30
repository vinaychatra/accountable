import { useState } from 'react'
import { createBrowserRouter, Outlet } from 'react-router'
import { NotFound } from '@/components/NotFound'
import { ServerBanner } from '@/components/ServerBanner'
import { TopBar } from '@/components/TopBar'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { ContactPage } from '@/contacts/ContactPage'
import { ContactsPage } from '@/contacts/ContactsPage'
import { DashboardPage } from '@/dashboard/DashboardPage'
import { DealForm } from '@/deals/DealForm'
import { DealPage } from '@/deals/DealPage'
import { DealsPage } from '@/deals/DealsPage'
import { OrganizationPage } from '@/organizations/OrganizationPage'
import { OrganizationsPage } from '@/organizations/OrganizationsPage'
import { PipelinePage } from '@/pipeline/PipelinePage'

function Layout() {
  const [newDealOpen, setNewDealOpen] = useState(false)
  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex min-h-screen flex-col">
        <TopBar onNewDeal={() => setNewDealOpen(true)} />
        <ServerBanner />
        <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col px-8 pt-7 pb-10">
          <Outlet />
        </main>
      </div>
      <DealForm open={newDealOpen} onOpenChange={setNewDealOpen} />
      <Toaster />
    </TooltipProvider>
  )
}

export const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <DashboardPage /> },
      { path: '/organizations', element: <OrganizationsPage /> },
      { path: '/organizations/:id', element: <OrganizationPage /> },
      { path: '/contacts', element: <ContactsPage /> },
      { path: '/contacts/:id', element: <ContactPage /> },
      { path: '/deals', element: <DealsPage /> },
      { path: '/deals/:id', element: <DealPage /> },
      { path: '/pipeline', element: <PipelinePage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
])

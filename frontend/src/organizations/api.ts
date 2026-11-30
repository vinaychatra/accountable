import { useMutation, useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Contact } from '@/contacts/api'
import type { Deal } from '@/deals/api'

export type Organization = {
  id: number
  name: string
  website: string | null
  industry: string | null
  notes: string | null
}
export type OrganizationRow = Organization & { contact_count: number; open_deal_count: number; open_value: number }
export type OrganizationDetail = Organization & { contacts: Contact[]; deals: Deal[] }
export type OrganizationInput = { name: string; website: string; industry: string; notes: string }

export function useOrganizations() {
  return useQuery({ queryKey: ['organizations'], queryFn: () => api<OrganizationRow[]>('/organizations') })
}

export function useOrganization(id: number, enabled = true) {
  return useQuery({
    queryKey: ['organization', id],
    queryFn: () => api<OrganizationDetail>(`/organizations/${id}`),
    enabled,
    retry: false,
  })
}

export function useSaveOrganization() {
  return useMutation({
    mutationFn: ({ id, input }: { id?: number; input: OrganizationInput }) =>
      api<Organization>(id ? `/organizations/${id}` : '/organizations', { method: id ? 'PUT' : 'POST', body: input }),
  })
}

export function useDeleteOrganization() {
  return useMutation({ mutationFn: (id: number) => api<void>(`/organizations/${id}`, { method: 'DELETE' }) })
}

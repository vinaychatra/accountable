import { useMutation, useQuery } from '@tanstack/react-query'
import { api, type Link } from '@/lib/api'
import type { Status } from '@/lib/stages'
import type { TimelineEntry } from '@/activities/api'
import type { Deal } from '@/deals/api'

export type Contact = {
  id: number
  name: string
  email: string | null
  phone: string | null
  job_title: string | null
  status: Status
  organization: Link | null
}
export type ContactRow = Contact & { last_activity: string | null }
export type ContactDetail = Contact & { deals: Deal[]; timeline: TimelineEntry[] }
export type ContactInput = {
  name: string
  email: string
  phone: string
  job_title: string
  organization_id: number | null
  status: Status
}

export function useContacts() {
  return useQuery({ queryKey: ['contacts'], queryFn: () => api<ContactRow[]>('/contacts') })
}

export function useContact(id: number, enabled = true) {
  return useQuery({
    queryKey: ['contact', id],
    queryFn: () => api<ContactDetail>(`/contacts/${id}`),
    enabled,
    retry: false,
  })
}

export function useSaveContact() {
  return useMutation({
    mutationFn: ({ id, input }: { id?: number; input: ContactInput }) =>
      api<Contact>(id ? `/contacts/${id}` : '/contacts', { method: id ? 'PUT' : 'POST', body: input }),
  })
}

export function useDeleteContact() {
  return useMutation({ mutationFn: (id: number) => api<void>(`/contacts/${id}`, { method: 'DELETE' }) })
}

import { websiteHref } from '@/lib/format'

/** An organization's website, opening in a new tab. A website that isn't http or https shows as text. */
export function WebsiteLink({
  website,
  onClick,
}: {
  website: string
  onClick?: (event: { stopPropagation: () => void }) => void
}) {
  const href = websiteHref(website)
  if (href === null) return <span>{website}</span>
  return (
    <a href={href} target="_blank" rel="noreferrer" onClick={onClick}>
      {website}
    </a>
  )
}

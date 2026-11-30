import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PanelSkeleton, TableSkeleton } from './Skeletons'

describe('Skeletons', () => {
  it.each([
    ['a table', <TableSkeleton key="table" />],
    ['a table with a set number of rows', <TableSkeleton key="rows" rows={3} />],
    ['a panel', <PanelSkeleton key="panel" />],
    ['a panel of a set height', <PanelSkeleton key="height" height="h-80" />],
  ])('tell assistive technology that %s is loading', (_what, skeleton) => {
    render(skeleton)
    expect(screen.getByLabelText('Loading')).toHaveAttribute('aria-busy', 'true')
  })
})

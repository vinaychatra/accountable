// The sample data's known figures, from docs/changes/mvp/plan.md "Proof". backend/tests check the same.
export const SAMPLE = {
  openPipeline: '$352,000',
  openDeals: 9,
  expected: '$178,300',
  wonThisMonth: '$63,000',
  wonThisMonthCount: 2,
  wonLastMonth: '$113,000',
  columns: {
    New: { count: 2, value: '$30,500', expected: '$3,050' },
    Qualified: { count: 2, value: '$69,000', expected: '$17,250' },
    Proposal: { count: 3, value: '$125,500', expected: '$62,750' },
    Negotiation: { count: 2, value: '$127,000', expected: '$95,250' },
    Won: { count: 8, value: '$331,000' },
    Lost: { count: 3, value: '$170,000' },
  },
  funnel: [
    { stage: 'New', value: '$853,000', deals: '20 deals' },
    { stage: 'Qualified', value: '$822,500', deals: '18 deals', share: '96%' },
    { stage: 'Proposal', value: '$708,500', deals: '15 deals', share: '86%' },
    { stage: 'Negotiation', value: '$531,000', deals: '11 deals', share: '75%' },
    { stage: 'Won', value: '$331,000', deals: '8 deals', share: '62%' },
  ],
  lateDeals: ['Data migration', 'Fleet tracking rollout', 'Maintenance contract'],
  overdue: 3,
  upcoming: 4,
}

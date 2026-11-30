import type { ReactNode } from 'react'

/** The white panel a chart's tooltip sits in. */
export function ChartTip({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-[10px] bg-white px-3 py-2 text-[12px] leading-normal whitespace-nowrap shadow-lift">
      <p className="font-semibold">{title}</p>
      {children}
    </div>
  )
}

/** The numbers behind a chart, for screen readers. */
export function HiddenTable({
  caption,
  headers,
  rows,
}: {
  caption: string
  headers: string[]
  rows: (string | number)[][]
}) {
  return (
    <table className="sr-only">
      <caption>{caption}</caption>
      <thead>
        <tr>
          {headers.map((header) => (
            <th key={header} scope="col">
              {header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={String(row[0])}>
            {row.map((cell, index) => (
              <td key={index}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

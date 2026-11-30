/** The small Sea Green mark beside the wordmark. There's no logo yet. */
export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden>
      <rect width="28" height="28" rx="8" fill="#06D6A0" />
      <path
        d="M8 14.5l4 4 8-9"
        fill="none"
        stroke="#073B4C"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function PurchaseOrderIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <rect x="6" y="2" width="12" height="4" rx="1" />
      <path d="M4 6h16v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6z" />
      <line x1="8" y1="11" x2="16" y2="11" />
      <line x1="8" y1="14" x2="14" y2="14" />
      <line x1="8" y1="17" x2="13" y2="17" />
      <path d="M17 13l3 3-3 3" />
      <line x1="20" y1="16" x2="12" y2="16" />
    </svg>
  )
}

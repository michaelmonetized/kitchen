/**
 * Kitchen mark
 *
 * Stove-pot glyph used as the product mark across marketing chrome.
 *
 * @param className - Optional sizing and color classes
 * @returns SVG mark
 */
export function KitchenMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden>
      <path
        d="M8 14h16v12a2 2 0 01-2 2H10a2 2 0 01-2-2V14z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M6 14h20M10 10h12M12 6h8"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M14 18h4M13 22h6"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

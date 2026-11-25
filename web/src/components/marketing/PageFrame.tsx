/**
 * Page frame
 *
 * Inner marketing pages sit under a fixed header. This is the shared inset.
 *
 * @param children - Page body
 * @param wide - Pricing-scale width
 * @returns main landmark
 */
export function PageFrame({
  children,
  wide = false,
}: {
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <main
      className={`mx-auto px-5 pb-24 pt-28 sm:px-8 sm:pb-32 sm:pt-32 ${
        wide ? "max-w-5xl" : "max-w-3xl"
      }`}
    >
      {children}
    </main>
  );
}

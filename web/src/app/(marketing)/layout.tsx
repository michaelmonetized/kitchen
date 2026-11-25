import { CustomCursor } from "@/components/marketing/CustomCursor";
import { Grain } from "@/components/marketing/Grain";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { MarketingHeader } from "@/components/marketing/MarketingHeader";
import { MarketingSkin } from "@/components/marketing/MarketingSkin";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <MarketingSkin>
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:bg-foreground focus:px-4 focus:py-2 focus:text-background"
      >
        Skip to content
      </a>
      <Grain />
      <CustomCursor />
      <MarketingHeader />
      <div id="content">
        {children}
      </div>
      <MarketingFooter />
    </MarketingSkin>
  );
}

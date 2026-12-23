import "./globals.css";
export const metadata = { title: "Cost-Apt: LLM cost optimiser", description: "See what your LLM workload costs and what you could save." };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}

import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Options Payoff Diagram — Interactive Demo",
  description: "Visualize options profit and loss at different price points. For education only.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

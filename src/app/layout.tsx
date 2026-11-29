import type { Metadata } from "next";
import { Geist_Mono, Poppins, Work_Sans } from "next/font/google";
import PortalAnalyticsTracker from "@/components/PortalAnalyticsTracker";
import "mapbox-gl/dist/mapbox-gl.css";
import "./globals.css";

// IPN brand type, shared with the public website.
const workSans = Work_Sans({
  variable: "--font-work-sans",
  subsets: ["latin"],
});

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["600", "700"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "IPN Member Portal",
  description:
    "Community discovery, events, and resources for the Intercollegiate Psychedelics Network.",
  icons: {
    icon: "/purple_icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${workSans.variable} ${poppins.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="h-full flex flex-col">
        <PortalAnalyticsTracker />
        {children}
      </body>
    </html>
  );
}

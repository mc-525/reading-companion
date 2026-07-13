import type { Metadata } from "next"
import "./globals.css"
import { Sidebar } from "@/components/sidebar"
import { DesktopPet } from "@/components/desktop-pet"
import { QuickCapture } from "@/components/quick-capture"
import { GlobalSearch } from "@/components/global-search"
import { Onboarding } from "@/components/onboarding"
import { ErrorBoundary } from "@/components/error-boundary"
import { SplashScreen } from "@/components/splash-screen"
import { RouteLoader } from "@/components/route-loader"
import { ToastProvider } from "@/components/toast"
import { DemoModeInit } from "@/components/demo-mode-init"

export const metadata: Metadata = {
  title: "Reading and Live",
  description: "Reading and Live — 阅读、记录、思考、成长",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="zh-CN">
      <body>
        <DemoModeInit />
        <ToastProvider>
          <SplashScreen />
          <RouteLoader />
          <Sidebar />
          <DesktopPet />
          <QuickCapture />
          <GlobalSearch />
          <Onboarding />
          <main className="ml-56 min-h-screen" style={{background:"var(--bg-page)"}}>
            <ErrorBoundary>
              {children}
            </ErrorBoundary>
          </main>
        </ToastProvider>
      </body>
    </html>
  )
}

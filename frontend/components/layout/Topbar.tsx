"use client"
import { usePathname } from "next/navigation"
import { Bell, Search } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"

const pageTitles: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/projects": "Projects",
  "/artifacts": "Artifacts",
  "/artifacts/charter": "Project Charter",
  "/artifacts/wbs": "Work Breakdown Structure",
  "/artifacts/schedule": "Schedule",
  "/artifacts/costs": "Cost Estimates",
  "/artifacts/quality": "Quality Plan",
  "/evm": "Earned Value Management",
  "/registers/risks": "Risk Register",
  "/registers/stakeholders": "Stakeholder Register",
  "/registers/requirements": "Requirements",
  "/registers/resources": "Resources & RACI",
  "/assistant": "AI Assistant",
  "/settings": "Settings",
}

export function Topbar() {
  const pathname = usePathname()
  const title = pageTitles[pathname] ?? "AI Project Manager"

  return (
    <header className="flex h-14 items-center justify-between border-b bg-white px-6 shrink-0">
      <h1 className="text-base font-semibold text-gray-800">{title}</h1>
      <div className="flex items-center gap-3">
        <div className="relative hidden md:block">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search..." className="pl-9 h-8 w-56 text-sm" />
        </div>
        <Button variant="ghost" size="icon" className="relative">
          <Bell className="h-4 w-4" />
        </Button>
        <div className="h-7 w-7 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold">
          PM
        </div>
      </div>
    </header>
  )
}

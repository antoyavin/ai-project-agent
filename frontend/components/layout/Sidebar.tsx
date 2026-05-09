"use client"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  LayoutDashboard, FolderKanban, FileText, TrendingUp,
  AlertTriangle, MessageSquare, Settings, ChevronRight,
  BookOpen, Users, ClipboardList, Network,
} from "lucide-react"
import { cn } from "@/lib/utils"

const nav = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/artifacts", label: "Artifacts", icon: FileText,
    children: [
      { href: "/artifacts/charter", label: "Charter" },
      { href: "/artifacts/wbs", label: "WBS" },
      { href: "/artifacts/schedule", label: "Schedule" },
      { href: "/artifacts/costs", label: "Costs" },
      { href: "/artifacts/quality", label: "Quality" },
    ]
  },
  { href: "/evm", label: "EVM", icon: TrendingUp },
  { href: "/registers", label: "Registers", icon: ClipboardList,
    children: [
      { href: "/registers/risks", label: "Risk Register" },
      { href: "/registers/stakeholders", label: "Stakeholders" },
      { href: "/registers/requirements", label: "Requirements" },
      { href: "/registers/resources", label: "Resources / RACI" },
    ]
  },
  { href: "/assistant", label: "AI Assistant", icon: MessageSquare },
  { href: "/settings", label: "Settings", icon: Settings },
]

export function Sidebar() {
  const pathname = usePathname()

  return (
    <aside className="flex h-screen w-60 flex-col bg-sidebar text-sidebar-foreground border-r border-sidebar-border shrink-0">
      {/* Logo */}
      <div className="flex items-center gap-2 px-5 py-5 border-b border-sidebar-border">
        <div className="h-8 w-8 rounded-lg bg-blue-500 flex items-center justify-center">
          <BookOpen className="h-4 w-4 text-white" />
        </div>
        <div>
          <p className="text-sm font-bold text-white leading-tight">PMBOK</p>
          <p className="text-[10px] text-blue-300 leading-tight">Project Manager AI</p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-0.5">
        {nav.map((item) => {
          const Icon = item.icon
          const isActive = pathname === item.href || pathname.startsWith(item.href + "/")
          const hasChildren = item.children && item.children.length > 0

          return (
            <div key={item.href}>
              <Link
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-sidebar-accent text-white"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-muted hover:text-white"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="flex-1">{item.label}</span>
                {hasChildren && <ChevronRight className="h-3 w-3 opacity-50" />}
              </Link>

              {hasChildren && isActive && (
                <div className="ml-9 mt-0.5 space-y-0.5">
                  {item.children!.map((child) => {
                    const childActive = pathname === child.href
                    return (
                      <Link
                        key={child.href}
                        href={child.href}
                        className={cn(
                          "block rounded-md px-3 py-1.5 text-xs transition-colors",
                          childActive
                            ? "text-white font-medium"
                            : "text-sidebar-foreground/50 hover:text-sidebar-foreground"
                        )}
                      >
                        {child.label}
                      </Link>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </nav>

      {/* Footer */}
      <div className="px-4 py-3 border-t border-sidebar-border">
        <p className="text-[10px] text-sidebar-foreground/30 text-center">PMBOK 7th Edition Aligned</p>
      </div>
    </aside>
  )
}

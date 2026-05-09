"use client"
import { useQuery } from "@tanstack/react-query"
import { api } from "@/lib/api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Badge } from "@/components/ui/badge"
import { FolderKanban, TrendingUp, AlertTriangle, CheckCircle2, Activity } from "lucide-react"
import Link from "next/link"
import { statusColor, fmtCurrency } from "@/lib/utils"

export default function Dashboard() {
  const { data: projects, isLoading } = useQuery({ queryKey: ["projects"], queryFn: api.getProjects })

  const active = projects?.filter(p => p.status === "active").length ?? 0
  const total = projects?.length ?? 0

  return (
    <div className="p-6 space-y-6">
      {/* KPI row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          icon={<FolderKanban className="h-5 w-5 text-blue-600" />}
          label="Total Projects"
          value={isLoading ? "—" : total.toString()}
          bg="bg-blue-50"
        />
        <KPICard
          icon={<Activity className="h-5 w-5 text-green-600" />}
          label="Active Projects"
          value={isLoading ? "—" : active.toString()}
          bg="bg-green-50"
        />
        <KPICard
          icon={<AlertTriangle className="h-5 w-5 text-orange-500" />}
          label="On Hold"
          value={isLoading ? "—" : (projects?.filter(p => p.status === "on_hold").length ?? 0).toString()}
          bg="bg-orange-50"
        />
        <KPICard
          icon={<CheckCircle2 className="h-5 w-5 text-gray-500" />}
          label="Closed"
          value={isLoading ? "—" : (projects?.filter(p => p.status === "closed").length ?? 0).toString()}
          bg="bg-gray-50"
        />
      </div>

      {/* Projects table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Projects</CardTitle>
          <Link href="/projects" className="text-sm text-blue-600 hover:underline">View all →</Link>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              {[1,2,3].map(i => <Skeleton key={i} className="h-10 w-full" />)}
            </div>
          ) : !projects?.length ? (
            <div className="text-center py-10 text-muted-foreground">
              <FolderKanban className="h-10 w-10 mx-auto mb-3 opacity-30" />
              <p>No projects yet.</p>
              <Link href="/projects" className="text-blue-600 text-sm hover:underline">Create your first project</Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="pb-2 pr-4 font-medium">Name</th>
                    <th className="pb-2 pr-4 font-medium">Status</th>
                    <th className="pb-2 pr-4 font-medium">Created</th>
                    <th className="pb-2 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {projects.slice(0, 8).map(p => (
                    <tr key={p.id} className="border-b last:border-0 hover:bg-gray-50">
                      <td className="py-2.5 pr-4 font-medium">{p.name}</td>
                      <td className="py-2.5 pr-4">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${statusColor(p.status)}`}>
                          {p.status.replace("_", " ")}
                        </span>
                      </td>
                      <td className="py-2.5 pr-4 text-muted-foreground">
                        {new Date(p.created_at).toLocaleDateString()}
                      </td>
                      <td className="py-2.5">
                        <Link href={`/projects?id=${p.id}`} className="text-blue-600 hover:underline text-xs">
                          Open →
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Quick links */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {[
          { href: "/evm", label: "EVM Calculator", desc: "Track cost & schedule performance", icon: TrendingUp },
          { href: "/registers/risks", label: "Risk Register", desc: "Identify and manage project risks", icon: AlertTriangle },
          { href: "/assistant", label: "AI Assistant", desc: "Get help generating PMBOK artifacts", icon: Activity },
        ].map(item => (
          <Link key={item.href} href={item.href}>
            <Card className="hover:shadow-md transition-shadow cursor-pointer h-full">
              <CardContent className="p-4">
                <item.icon className="h-5 w-5 text-blue-600 mb-2" />
                <p className="font-medium text-sm">{item.label}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{item.desc}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  )
}

function KPICard({ icon, label, value, bg }: { icon: React.ReactNode; label: string; value: string; bg: string }) {
  return (
    <Card>
      <CardContent className="p-4 flex items-center gap-3">
        <div className={`h-10 w-10 rounded-lg ${bg} flex items-center justify-center shrink-0`}>
          {icon}
        </div>
        <div>
          <p className="text-2xl font-bold">{value}</p>
          <p className="text-xs text-muted-foreground">{label}</p>
        </div>
      </CardContent>
    </Card>
  )
}

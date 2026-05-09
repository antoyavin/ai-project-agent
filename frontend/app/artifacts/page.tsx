import Link from "next/link"
import { Card, CardContent } from "@/components/ui/card"
import { FileText, Network, Calendar, DollarSign, CheckSquare } from "lucide-react"

const artifacts = [
  { href: "/artifacts/charter", icon: FileText, label: "Project Charter", desc: "Objectives, scope, constraints, deliverables, and success criteria" },
  { href: "/artifacts/wbs", icon: Network, label: "Work Breakdown Structure", desc: "Hierarchical decomposition of project deliverables and work packages" },
  { href: "/artifacts/schedule", icon: Calendar, label: "Schedule & Network", desc: "Activities, dependencies, critical path analysis (CPM)" },
  { href: "/artifacts/costs", icon: DollarSign, label: "Cost Estimates", desc: "Estimate costs by WBS/activity and compute BAC with contingency" },
  { href: "/artifacts/quality", icon: CheckSquare, label: "Quality Plan", desc: "Acceptance criteria, checklists, audit plans, NCRs" },
]

export default function ArtifactsPage() {
  return (
    <div className="p-6">
      <h2 className="text-lg font-semibold mb-4">PMBOK Artifacts</h2>
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {artifacts.map(a => (
          <Link key={a.href} href={a.href}>
            <Card className="hover:shadow-md transition-all cursor-pointer hover:border-blue-200 h-full">
              <CardContent className="p-5">
                <a.icon className="h-6 w-6 text-blue-600 mb-3" />
                <h3 className="font-semibold text-sm mb-1">{a.label}</h3>
                <p className="text-xs text-muted-foreground">{a.desc}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  )
}

import Link from "next/link"
import { Card, CardContent } from "@/components/ui/card"
import { AlertTriangle, Users, ClipboardList, Network } from "lucide-react"

const registers = [
  { href: "/registers/risks", icon: AlertTriangle, label: "Risk Register", desc: "Identify, assess, and respond to project risks" },
  { href: "/registers/stakeholders", icon: Users, label: "Stakeholder Register", desc: "Power/interest grid and engagement planning" },
  { href: "/registers/requirements", icon: ClipboardList, label: "Requirements", desc: "Trace requirements to deliverables and tests" },
  { href: "/registers/resources", icon: Network, label: "Resources & RACI", desc: "Team roster and responsibility assignment matrix" },
]

export default function RegistersPage() {
  return (
    <div className="p-6">
      <h2 className="text-lg font-semibold mb-4">Project Registers</h2>
      <div className="grid md:grid-cols-2 gap-4">
        {registers.map(r => (
          <Link key={r.href} href={r.href}>
            <Card className="hover:shadow-md transition-all cursor-pointer hover:border-blue-200 h-full">
              <CardContent className="p-5">
                <r.icon className="h-6 w-6 text-blue-600 mb-3" />
                <h3 className="font-semibold text-sm mb-1">{r.label}</h3>
                <p className="text-xs text-muted-foreground">{r.desc}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  )
}

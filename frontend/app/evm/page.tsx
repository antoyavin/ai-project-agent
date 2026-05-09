"use client"
import { useState } from "react"
import { useQuery, useMutation } from "@tanstack/react-query"
import { api, type EVMInput, type EVMReport } from "@/lib/api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/lib/use-toast"
import { fmt, fmtCurrency, cpiColor } from "@/lib/utils"
import ReactMarkdown from "react-markdown"
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from "recharts"

const emptyInput: EVMInput = {
  status_date: new Date().toISOString().split("T")[0],
  bac: 0, pv: 0, ev: 0, ac: 0, eac_method: "cpi",
}

export default function EVMPage() {
  const { toast } = useToast()
  const [pid, setPid] = useState<number | null>(null)
  const [form, setForm] = useState<EVMInput>(emptyInput)
  const [result, setResult] = useState<EVMReport | null>(null)

  const { data: projects } = useQuery({ queryKey: ["projects"], queryFn: api.getProjects })
  const { data: history } = useQuery({
    queryKey: ["evm-report", pid],
    queryFn: () => api.getEVMReport(pid!),
    enabled: !!pid,
  })

  const compute = useMutation({
    mutationFn: (d: EVMInput) => api.recordEVM(pid!, d),
    onSuccess: (data) => {
      setResult(data)
      toast({ title: "EVM computed & saved", variant: "success" as any })
    },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  })

  function field(key: keyof EVMInput) {
    return {
      value: form[key] as any,
      onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
        setForm(f => ({ ...f, [key]: key === "status_date" || key === "eac_method" ? e.target.value : parseFloat(e.target.value) || 0 })),
    }
  }

  const chartData = history?.snapshots?.slice(0, 10).reverse().map(s => ({
    date: s.status_date, BAC: s.bac, PV: s.pv, EV: s.ev, AC: s.ac,
  }))

  return (
    <div className="p-6 space-y-6">
      {/* Project selector */}
      <Card>
        <CardContent className="p-4 flex items-center gap-4">
          <Label className="whitespace-nowrap">Select Project</Label>
          <Select value={pid?.toString() ?? ""} onValueChange={v => setPid(Number(v))}>
            <SelectTrigger className="w-64">
              <SelectValue placeholder="Choose a project…" />
            </SelectTrigger>
            <SelectContent>
              {projects?.map(p => <SelectItem key={p.id} value={p.id.toString()}>{p.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Input form */}
        <Card>
          <CardHeader><CardTitle>EVM Inputs</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Status Date</Label>
                <Input type="date" className="mt-1" value={form.status_date}
                  onChange={e => setForm(f => ({ ...f, status_date: e.target.value }))} />
              </div>
              <div><Label>EAC Method</Label>
                <Select value={form.eac_method} onValueChange={v => setForm(f => ({ ...f, eac_method: v }))}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cpi">CPI (BAC/CPI)</SelectItem>
                    <SelectItem value="remaining">Remaining at Planned Rate</SelectItem>
                    <SelectItem value="tcpi">TCPI-based</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            {([["bac", "BAC — Budget at Completion ($)"], ["pv", "PV — Planned Value ($)"], ["ev", "EV — Earned Value ($)"], ["ac", "AC — Actual Cost ($)"]] as [keyof EVMInput, string][]).map(([k, label]) => (
              <div key={k}>
                <Label>{label}</Label>
                <Input type="number" step="any" className="mt-1" {...field(k)} />
              </div>
            ))}
            <Button onClick={() => pid && compute.mutate(form)} disabled={!pid || compute.isPending} className="w-full">
              {compute.isPending ? "Computing…" : "Compute EVM"}
            </Button>
            {!pid && <p className="text-xs text-muted-foreground text-center">Select a project first</p>}
          </CardContent>
        </Card>

        {/* Results */}
        {result && (
          <Card>
            <CardHeader><CardTitle>EVM Results — {result.status_date}</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {/* KPI grid */}
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: "BAC", value: fmtCurrency(result.bac) },
                  { label: "PV", value: fmtCurrency(result.pv) },
                  { label: "EV", value: fmtCurrency(result.ev) },
                  { label: "AC", value: fmtCurrency(result.ac) },
                  { label: "CV", value: fmtCurrency(result.cv), color: (result.cv ?? 0) >= 0 ? "text-green-600" : "text-red-600" },
                  { label: "SV", value: fmtCurrency(result.sv), color: (result.sv ?? 0) >= 0 ? "text-green-600" : "text-red-600" },
                  { label: "CPI", value: fmt(result.cpi), color: cpiColor(result.cpi) },
                  { label: "SPI", value: fmt(result.spi), color: cpiColor(result.spi) },
                  { label: "EAC", value: fmtCurrency(result.eac) },
                  { label: "ETC", value: fmtCurrency(result.etc) },
                  { label: "VAC", value: fmtCurrency(result.vac), color: (result.vac ?? 0) >= 0 ? "text-green-600" : "text-red-600" },
                  { label: "TCPI", value: fmt(result.tcpi) },
                ].map(m => (
                  <div key={m.label} className="bg-gray-50 rounded-lg p-2.5">
                    <p className="text-xs text-muted-foreground">{m.label}</p>
                    <p className={`font-bold text-sm mt-0.5 ${m.color ?? ""}`}>{m.value}</p>
                  </div>
                ))}
              </div>

              {result.warnings?.length > 0 && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                  <p className="text-xs font-medium text-yellow-800 mb-1">Warnings</p>
                  {result.warnings.map((w, i) => <p key={i} className="text-xs text-yellow-700">{w}</p>)}
                </div>
              )}

              {result.narrative && (
                <div className="bg-blue-50 border border-blue-100 rounded-lg p-3">
                  <p className="text-xs font-semibold text-blue-800 mb-2">AI Diagnosis</p>
                  <div className="prose text-xs text-blue-900">
                    <ReactMarkdown>{result.narrative}</ReactMarkdown>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Trend chart */}
      {chartData && chartData.length > 1 && (
        <Card>
          <CardHeader><CardTitle>EVM Trend</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" className="opacity-40" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tickFormatter={v => `$${(v/1000).toFixed(0)}k`} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v: any) => fmtCurrency(v)} />
                <Legend />
                <Line type="monotone" dataKey="BAC" stroke="#94a3b8" strokeDasharray="5 5" dot={false} />
                <Line type="monotone" dataKey="PV" stroke="#3b82f6" strokeWidth={2} dot />
                <Line type="monotone" dataKey="EV" stroke="#22c55e" strokeWidth={2} dot />
                <Line type="monotone" dataKey="AC" stroke="#f97316" strokeWidth={2} dot />
              </LineChart>
            </ResponsiveContainer>
            <div className="flex gap-4 justify-center mt-2 text-xs text-muted-foreground">
              <span className="flex items-center gap-1"><span className="h-2 w-4 bg-blue-500 inline-block rounded" /> PV</span>
              <span className="flex items-center gap-1"><span className="h-2 w-4 bg-green-500 inline-block rounded" /> EV</span>
              <span className="flex items-center gap-1"><span className="h-2 w-4 bg-orange-500 inline-block rounded" /> AC</span>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

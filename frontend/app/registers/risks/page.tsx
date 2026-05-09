"use client"
import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { api, type Risk, type RiskCreate } from "@/lib/api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { useToast } from "@/lib/use-toast"
import { Plus, Pencil, Trash2, AlertTriangle } from "lucide-react"
import { statusColor } from "@/lib/utils"

const emptyForm: RiskCreate = {
  title: "", description: "", category: "technical",
  probability: 3, impact: 3, strategy: "mitigate",
  owner: "", status: "open", response_plan: "", emv: undefined, notes: "",
}

const STRATEGY_COLORS: Record<string, string> = {
  avoid: "bg-red-100 text-red-700",
  transfer: "bg-blue-100 text-blue-700",
  mitigate: "bg-yellow-100 text-yellow-700",
  accept: "bg-green-100 text-green-700",
  escalate: "bg-purple-100 text-purple-700",
}

function scoreColor(score: number) {
  if (score >= 15) return "bg-red-100 text-red-800 font-bold"
  if (score >= 8) return "bg-yellow-100 text-yellow-800"
  return "bg-green-100 text-green-800"
}

export default function RisksPage() {
  const qc = useQueryClient()
  const { toast } = useToast()
  const [pid, setPid] = useState<number | null>(null)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Risk | null>(null)
  const [form, setForm] = useState<RiskCreate>(emptyForm)

  const { data: projects } = useQuery({ queryKey: ["projects"], queryFn: api.getProjects })
  const { data: risks, isLoading } = useQuery({
    queryKey: ["risks", pid], queryFn: () => api.getRisks(pid!), enabled: !!pid,
  })

  const create = useMutation({
    mutationFn: (d: RiskCreate) => api.createRisk(pid!, d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["risks", pid] }); setOpen(false); toast({ title: "Risk added", variant: "success" as any }) },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  })
  const update = useMutation({
    mutationFn: ({ id, d }: { id: number; d: RiskCreate }) => api.updateRisk(pid!, id, d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["risks", pid] }); setOpen(false); toast({ title: "Risk updated", variant: "success" as any }) },
  })
  const remove = useMutation({
    mutationFn: (id: number) => api.deleteRisk(pid!, id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["risks", pid] }),
  })

  function openCreate() { setEditing(null); setForm(emptyForm); setOpen(true) }
  function openEdit(r: Risk) { setEditing(r); setForm({ ...r }); setOpen(true) }
  function submit() { editing ? update.mutate({ id: editing.id, d: form }) : create.mutate(form) }
  function f<K extends keyof RiskCreate>(k: K, v: RiskCreate[K]) { setForm(prev => ({ ...prev, [k]: v })) }

  const high = risks?.filter(r => (r.risk_score ?? 0) >= 15).length ?? 0
  const medium = risks?.filter(r => (r.risk_score ?? 0) >= 8 && (r.risk_score ?? 0) < 15).length ?? 0

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-orange-500" />
          <h2 className="font-semibold text-lg">Risk Register</h2>
        </div>
        <Select value={pid?.toString() ?? ""} onValueChange={v => setPid(Number(v))}>
          <SelectTrigger className="w-52 h-8 text-sm"><SelectValue placeholder="Select project…" /></SelectTrigger>
          <SelectContent>{projects?.map(p => <SelectItem key={p.id} value={p.id.toString()}>{p.name}</SelectItem>)}</SelectContent>
        </Select>
        {pid && <Button onClick={openCreate} size="sm"><Plus className="h-4 w-4 mr-1" /> Add Risk</Button>}
        {risks?.length ? (
          <div className="ml-auto flex gap-3 text-sm">
            <span className="bg-red-100 text-red-700 px-2 py-0.5 rounded-full text-xs font-medium">{high} High</span>
            <span className="bg-yellow-100 text-yellow-700 px-2 py-0.5 rounded-full text-xs font-medium">{medium} Medium</span>
          </div>
        ) : null}
      </div>

      {!pid ? (
        <Card><CardContent className="py-12 text-center text-muted-foreground">Select a project to view risks</CardContent></Card>
      ) : isLoading ? (
        <div className="space-y-2">{[1,2,3].map(i => <div key={i} className="h-14 bg-muted animate-pulse rounded-lg" />)}</div>
      ) : !risks?.length ? (
        <Card><CardContent className="py-12 text-center">
          <AlertTriangle className="h-10 w-10 mx-auto text-muted-foreground/30 mb-3" />
          <p className="text-muted-foreground">No risks recorded.</p>
          <Button onClick={openCreate} className="mt-4" variant="outline" size="sm">Add first risk</Button>
        </CardContent></Card>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b text-left text-xs text-muted-foreground">
                {["ID","Title","Category","P","I","Score","Strategy","Owner","Status",""].map(h => (
                  <th key={h} className="px-3 py-2.5 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {risks.map(r => (
                <tr key={r.id} className="border-b hover:bg-gray-50">
                  <td className="px-3 py-2.5 font-mono text-xs text-muted-foreground">{r.risk_id}</td>
                  <td className="px-3 py-2.5 font-medium max-w-[160px] truncate">{r.title}</td>
                  <td className="px-3 py-2.5 capitalize">{r.category}</td>
                  <td className="px-3 py-2.5 text-center">{r.probability}</td>
                  <td className="px-3 py-2.5 text-center">{r.impact}</td>
                  <td className="px-3 py-2.5">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${scoreColor(r.risk_score ?? 0)}`}>
                      {r.risk_score?.toFixed(0)}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <span className={`px-2 py-0.5 rounded-full text-xs capitalize ${STRATEGY_COLORS[r.strategy] ?? ""}`}>{r.strategy}</span>
                  </td>
                  <td className="px-3 py-2.5 text-muted-foreground max-w-[100px] truncate">{r.owner ?? "—"}</td>
                  <td className="px-3 py-2.5">
                    <span className={`px-2 py-0.5 rounded-full text-xs ${statusColor(r.status)}`}>{r.status}</span>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(r)}><Pencil className="h-3 w-3" /></Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => { if(confirm("Delete?")) remove.mutate(r.id) }}><Trash2 className="h-3 w-3" /></Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{editing ? "Edit Risk" : "Add Risk"}</DialogTitle></DialogHeader>
          <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
            <div><Label>Title *</Label><Input className="mt-1" value={form.title} onChange={e => f("title", e.target.value)} /></div>
            <div><Label>Description</Label><Textarea className="mt-1" rows={2} value={form.description ?? ""} onChange={e => f("description", e.target.value)} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Category</Label>
                <Select value={form.category} onValueChange={v => f("category", v)}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["technical","schedule","cost","quality","external","organizational"].map(c => <SelectItem key={c} value={c} className="capitalize">{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div><Label>Strategy</Label>
                <Select value={form.strategy} onValueChange={v => f("strategy", v)}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["avoid","transfer","mitigate","accept","escalate"].map(s => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div><Label>Probability (1-5)</Label><Input type="number" min={1} max={5} className="mt-1" value={form.probability} onChange={e => f("probability", parseInt(e.target.value) || 3)} /></div>
              <div><Label>Impact (1-5)</Label><Input type="number" min={1} max={5} className="mt-1" value={form.impact} onChange={e => f("impact", parseInt(e.target.value) || 3)} /></div>
              <div><Label>EMV ($)</Label><Input type="number" className="mt-1" value={form.emv ?? ""} onChange={e => f("emv", e.target.value ? parseFloat(e.target.value) : undefined)} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Owner</Label><Input className="mt-1" value={form.owner ?? ""} onChange={e => f("owner", e.target.value)} /></div>
              <div><Label>Status</Label>
                <Select value={form.status} onValueChange={v => f("status", v)}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["open","monitoring","closed"].map(s => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div><Label>Response Plan</Label><Textarea className="mt-1" rows={2} value={form.response_plan ?? ""} onChange={e => f("response_plan", e.target.value)} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={submit} disabled={!form.title}>{editing ? "Save" : "Add Risk"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

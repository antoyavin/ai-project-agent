"use client"
import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { api, type CostItem, type CostCreate } from "@/lib/api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { useToast } from "@/lib/use-toast"
import { Plus, Trash2, DollarSign, Pencil } from "lucide-react"
import { fmtCurrency } from "@/lib/utils"

const empty: CostCreate = { description: "", cost_type: "labor", estimated_cost: 0, actual_cost: 0, contingency_percent: 0 }

export default function CostsPage() {
  const qc = useQueryClient()
  const { toast } = useToast()
  const [pid, setPid] = useState<number | null>(null)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<CostItem | null>(null)
  const [form, setForm] = useState<CostCreate>(empty)

  const { data: projects } = useQuery({ queryKey: ["projects"], queryFn: api.getProjects })
  const { data: costs, isLoading } = useQuery({ queryKey: ["costs", pid], queryFn: () => api.getCosts(pid!), enabled: !!pid })
  const { data: summary } = useQuery({ queryKey: ["cost-summary", pid], queryFn: () => api.getCostSummary(pid!), enabled: !!pid })

  const create = useMutation({
    mutationFn: (d: CostCreate) => api.createCost(pid!, d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["costs", pid] }); qc.invalidateQueries({ queryKey: ["cost-summary", pid] }); setOpen(false); toast({ title: "Cost added", variant: "success" as any }) },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  })
  const update = useMutation({
    mutationFn: ({ id, d }: { id: number; d: CostCreate }) => api.updateCost(pid!, id, d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["costs", pid] }); qc.invalidateQueries({ queryKey: ["cost-summary", pid] }); setOpen(false); toast({ title: "Updated", variant: "success" as any }) },
  })
  const remove = useMutation({
    mutationFn: (id: number) => api.deleteCost(pid!, id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["costs", pid] }); qc.invalidateQueries({ queryKey: ["cost-summary", pid] }) },
  })

  function f<K extends keyof CostCreate>(k: K, v: CostCreate[K]) { setForm(p => ({ ...p, [k]: v })) }

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-2"><DollarSign className="h-5 w-5 text-blue-600" /><h2 className="font-semibold text-lg">Cost Estimates</h2></div>
        <Select value={pid?.toString() ?? ""} onValueChange={v => setPid(Number(v))}>
          <SelectTrigger className="w-52 h-8 text-sm"><SelectValue placeholder="Select project…" /></SelectTrigger>
          <SelectContent>{projects?.map(p => <SelectItem key={p.id} value={p.id.toString()}>{p.name}</SelectItem>)}</SelectContent>
        </Select>
        {pid && <Button size="sm" onClick={() => { setEditing(null); setForm(empty); setOpen(true) }}><Plus className="h-4 w-4 mr-1" /> Add Cost</Button>}
      </div>

      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">BAC (w/ Contingency)</p><p className="text-xl font-bold text-blue-600">{fmtCurrency(summary.bac)}</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Total Actual</p><p className="text-xl font-bold">{fmtCurrency(summary.total_actual)}</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Cost Items</p><p className="text-xl font-bold">{summary.item_count}</p></CardContent></Card>
        </div>
      )}

      {!pid ? (
        <Card><CardContent className="py-12 text-center text-muted-foreground text-sm">Select a project</CardContent></Card>
      ) : isLoading ? (
        <div className="space-y-2">{[1,2,3].map(i => <div key={i} className="h-12 bg-muted animate-pulse rounded-lg" />)}</div>
      ) : !costs?.length ? (
        <Card><CardContent className="py-12 text-center"><p className="text-sm text-muted-foreground mb-3">No cost items yet</p><Button size="sm" onClick={() => setOpen(true)}>Add first cost</Button></CardContent></Card>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b bg-gray-50 text-xs text-muted-foreground">
              {["Description","Type","Estimated","Contingency","Total","Actual",""].map(h => <th key={h} className="px-3 py-2.5 font-medium text-left">{h}</th>)}
            </tr></thead>
            <tbody>
              {costs.map(c => (
                <tr key={c.id} className="border-b hover:bg-gray-50">
                  <td className="px-3 py-2.5 font-medium max-w-[200px] truncate">{c.description}</td>
                  <td className="px-3 py-2.5 capitalize text-muted-foreground">{c.cost_type}</td>
                  <td className="px-3 py-2.5">{fmtCurrency(c.estimated_cost)}</td>
                  <td className="px-3 py-2.5 text-center">{c.contingency_percent}%</td>
                  <td className="px-3 py-2.5 font-medium">{fmtCurrency(c.total_with_contingency)}</td>
                  <td className="px-3 py-2.5 text-muted-foreground">{fmtCurrency(c.actual_cost)}</td>
                  <td className="px-3 py-2.5">
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setEditing(c); setForm({ description: c.description, cost_type: c.cost_type, wbs_item_id: c.wbs_item_id, estimated_cost: c.estimated_cost, actual_cost: c.actual_cost, contingency_percent: c.contingency_percent }); setOpen(true) }}><Pencil className="h-3 w-3" /></Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => { if(confirm("Delete?")) remove.mutate(c.id) }}><Trash2 className="h-3 w-3" /></Button>
                    </div>
                  </td>
                </tr>
              ))}
              <tr className="border-t-2 bg-gray-50 font-semibold">
                <td colSpan={4} className="px-3 py-2.5 text-right text-sm">Total</td>
                <td className="px-3 py-2.5 text-blue-600">{fmtCurrency(summary?.bac)}</td>
                <td className="px-3 py-2.5">{fmtCurrency(summary?.total_actual)}</td>
                <td />
              </tr>
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? "Edit Cost" : "Add Cost Item"}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Description *</Label><Input className="mt-1" value={form.description} onChange={e => f("description", e.target.value)} /></div>
            <div><Label>Type</Label>
              <Select value={form.cost_type} onValueChange={v => f("cost_type", v)}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>{["labor","material","equipment","subcontract","travel","other"].map(t => <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div><Label>Estimated ($)</Label><Input type="number" min={0} className="mt-1" value={form.estimated_cost} onChange={e => f("estimated_cost", parseFloat(e.target.value)||0)} /></div>
              <div><Label>Actual ($)</Label><Input type="number" min={0} className="mt-1" value={form.actual_cost} onChange={e => f("actual_cost", parseFloat(e.target.value)||0)} /></div>
              <div><Label>Contingency %</Label><Input type="number" min={0} max={100} className="mt-1" value={form.contingency_percent} onChange={e => f("contingency_percent", parseFloat(e.target.value)||0)} /></div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={() => editing ? update.mutate({ id: editing.id, d: form }) : create.mutate(form)} disabled={!form.description}>
              {editing ? "Save" : "Add"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

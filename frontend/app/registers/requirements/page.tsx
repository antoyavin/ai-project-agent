"use client"
import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { api, type Requirement, type RequirementCreate } from "@/lib/api"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { useToast } from "@/lib/use-toast"
import { Plus, Pencil, Trash2, ClipboardList } from "lucide-react"
import { statusColor } from "@/lib/utils"

const empty: RequirementCreate = { title: "", description: "", category: "functional", source: "", priority: "medium", status: "draft", rationale: "", linked_deliverables: "", linked_tests: "" }

export default function RequirementsPage() {
  const qc = useQueryClient()
  const { toast } = useToast()
  const [pid, setPid] = useState<number | null>(null)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Requirement | null>(null)
  const [form, setForm] = useState<RequirementCreate>(empty)

  const { data: projects } = useQuery({ queryKey: ["projects"], queryFn: api.getProjects })
  const { data: reqs, isLoading } = useQuery({
    queryKey: ["requirements", pid], queryFn: () => api.getRequirements(pid!), enabled: !!pid,
  })
  const create = useMutation({
    mutationFn: (d: RequirementCreate) => api.createRequirement(pid!, d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["requirements", pid] }); setOpen(false); toast({ title: "Requirement added", variant: "success" as any }) },
  })
  const update = useMutation({
    mutationFn: ({ id, d }: { id: number; d: RequirementCreate }) => api.updateRequirement(pid!, id, d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["requirements", pid] }); setOpen(false); toast({ title: "Updated", variant: "success" as any }) },
  })
  const remove = useMutation({
    mutationFn: (id: number) => api.deleteRequirement(pid!, id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["requirements", pid] }),
  })

  function f<K extends keyof RequirementCreate>(k: K, v: RequirementCreate[K]) { setForm(p => ({ ...p, [k]: v })) }
  const priorityColor: Record<string, string> = { critical: "bg-red-200 text-red-900", high: "bg-red-100 text-red-800", medium: "bg-yellow-100 text-yellow-800", low: "bg-green-100 text-green-800" }

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-2">
          <ClipboardList className="h-5 w-5 text-blue-600" />
          <h2 className="font-semibold text-lg">Requirements</h2>
        </div>
        <Select value={pid?.toString() ?? ""} onValueChange={v => setPid(Number(v))}>
          <SelectTrigger className="w-52 h-8 text-sm"><SelectValue placeholder="Select project…" /></SelectTrigger>
          <SelectContent>{projects?.map(p => <SelectItem key={p.id} value={p.id.toString()}>{p.name}</SelectItem>)}</SelectContent>
        </Select>
        {pid && <Button onClick={() => { setEditing(null); setForm(empty); setOpen(true) }} size="sm"><Plus className="h-4 w-4 mr-1" /> Add</Button>}
      </div>

      {!pid ? (
        <Card><CardContent className="py-12 text-center text-muted-foreground text-sm">Select a project</CardContent></Card>
      ) : isLoading ? (
        <div className="space-y-2">{[1,2,3].map(i => <div key={i} className="h-14 bg-muted animate-pulse rounded-lg" />)}</div>
      ) : !reqs?.length ? (
        <Card><CardContent className="py-12 text-center"><p className="text-muted-foreground text-sm">No requirements yet.</p></CardContent></Card>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b bg-gray-50 text-xs text-muted-foreground">
              {["ID","Title","Category","Priority","Status","Source",""].map(h => <th key={h} className="px-3 py-2.5 font-medium text-left">{h}</th>)}
            </tr></thead>
            <tbody>
              {reqs.map(r => (
                <tr key={r.id} className="border-b hover:bg-gray-50">
                  <td className="px-3 py-2.5 font-mono text-xs text-blue-600 font-semibold">{r.req_id}</td>
                  <td className="px-3 py-2.5 font-medium max-w-[200px]"><p className="truncate">{r.title}</p></td>
                  <td className="px-3 py-2.5 capitalize text-muted-foreground">{r.category}</td>
                  <td className="px-3 py-2.5"><span className={`px-2 py-0.5 rounded-full text-xs capitalize ${priorityColor[r.priority] ?? ""}`}>{r.priority}</span></td>
                  <td className="px-3 py-2.5"><span className={`px-2 py-0.5 rounded-full text-xs capitalize ${statusColor(r.status)}`}>{r.status}</span></td>
                  <td className="px-3 py-2.5 text-muted-foreground text-xs">{r.source ?? "—"}</td>
                  <td className="px-3 py-2.5">
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setEditing(r); setForm({ ...r }); setOpen(true) }}><Pencil className="h-3 w-3" /></Button>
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
          <DialogHeader><DialogTitle>{editing ? "Edit Requirement" : "New Requirement"}</DialogTitle></DialogHeader>
          <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
            <div><Label>Title *</Label><Input className="mt-1" value={form.title} onChange={e => f("title", e.target.value)} /></div>
            <div><Label>Description</Label><Textarea className="mt-1" rows={2} value={form.description ?? ""} onChange={e => f("description", e.target.value)} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Category</Label>
                <Select value={form.category} onValueChange={v => f("category", v)}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>{["functional","non-functional","business","technical","compliance"].map(c => <SelectItem key={c} value={c} className="capitalize">{c}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div><Label>Priority</Label>
                <Select value={form.priority} onValueChange={v => f("priority", v)}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>{["critical","high","medium","low"].map(p => <SelectItem key={p} value={p} className="capitalize">{p}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Status</Label>
                <Select value={form.status} onValueChange={v => f("status", v)}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>{["draft","approved","deferred","rejected"].map(s => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div><Label>Source</Label><Input className="mt-1" value={form.source ?? ""} onChange={e => f("source", e.target.value)} /></div>
            </div>
            <div><Label>Rationale</Label><Textarea className="mt-1" rows={2} value={form.rationale ?? ""} onChange={e => f("rationale", e.target.value)} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={() => editing ? update.mutate({ id: editing.id, d: form }) : create.mutate(form)} disabled={!form.title}>
              {editing ? "Save" : "Add Requirement"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

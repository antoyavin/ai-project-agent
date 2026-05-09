"use client"
import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { api, type QualityItem, type QualityCreate } from "@/lib/api"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { useToast } from "@/lib/use-toast"
import { Plus, Pencil, Trash2, CheckSquare } from "lucide-react"
import { statusColor } from "@/lib/utils"

const empty: QualityCreate = { deliverable: "", acceptance_criteria: "", checklist: [], audit_date: undefined, status: "pending", ncr_description: "", corrective_action: "", responsible: "" }

export default function QualityPage() {
  const qc = useQueryClient()
  const { toast } = useToast()
  const [pid, setPid] = useState<number | null>(null)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<QualityItem | null>(null)
  const [form, setForm] = useState<QualityCreate>(empty)
  const [checklistInput, setChecklistInput] = useState("")

  const { data: projects } = useQuery({ queryKey: ["projects"], queryFn: api.getProjects })
  const { data: items, isLoading } = useQuery({ queryKey: ["quality", pid], queryFn: () => api.getQuality(pid!), enabled: !!pid })

  const create = useMutation({ mutationFn: (d: QualityCreate) => api.createQuality(pid!, d), onSuccess: () => { qc.invalidateQueries({ queryKey: ["quality", pid] }); setOpen(false); toast({ title: "Added", variant: "success" as any }) } })
  const update = useMutation({ mutationFn: ({ id, d }: { id: number; d: QualityCreate }) => api.updateQuality(pid!, id, d), onSuccess: () => { qc.invalidateQueries({ queryKey: ["quality", pid] }); setOpen(false); toast({ title: "Updated", variant: "success" as any }) } })
  const remove = useMutation({ mutationFn: (id: number) => api.deleteQuality(pid!, id), onSuccess: () => qc.invalidateQueries({ queryKey: ["quality", pid] }) })

  function f<K extends keyof QualityCreate>(k: K, v: QualityCreate[K]) { setForm(p => ({ ...p, [k]: v })) }

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-2"><CheckSquare className="h-5 w-5 text-blue-600" /><h2 className="font-semibold text-lg">Quality Plan</h2></div>
        <Select value={pid?.toString() ?? ""} onValueChange={v => setPid(Number(v))}>
          <SelectTrigger className="w-52 h-8 text-sm"><SelectValue placeholder="Select project…" /></SelectTrigger>
          <SelectContent>{projects?.map(p => <SelectItem key={p.id} value={p.id.toString()}>{p.name}</SelectItem>)}</SelectContent>
        </Select>
        {pid && <Button size="sm" onClick={() => { setEditing(null); setForm(empty); setChecklistInput(""); setOpen(true) }}><Plus className="h-4 w-4 mr-1" /> Add</Button>}
      </div>

      {!pid ? (
        <Card><CardContent className="py-12 text-center text-muted-foreground text-sm">Select a project</CardContent></Card>
      ) : !items?.length ? (
        <Card><CardContent className="py-12 text-center"><p className="text-sm text-muted-foreground mb-3">No quality items</p><Button size="sm" onClick={() => setOpen(true)}>Add first item</Button></CardContent></Card>
      ) : (
        <div className="grid gap-3">
          {items.map(q => (
            <Card key={q.id}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-medium text-sm">{q.deliverable}</h3>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${statusColor(q.status)}`}>{q.status}</span>
                    </div>
                    {q.acceptance_criteria && <p className="text-xs text-muted-foreground mb-1">{q.acceptance_criteria}</p>}
                    {q.checklist && q.checklist.length > 0 && (
                      <div className="mt-1">
                        {q.checklist.slice(0, 3).map((c, i) => <p key={i} className="text-xs text-muted-foreground">✓ {c}</p>)}
                        {q.checklist.length > 3 && <p className="text-xs text-blue-600">+{q.checklist.length - 3} more</p>}
                      </div>
                    )}
                    {q.ncr_description && <p className="text-xs text-red-600 mt-1">NCR: {q.ncr_description}</p>}
                  </div>
                  <div className="flex gap-1 ml-3">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setEditing(q); setForm({ ...q, checklist: q.checklist ?? [] }); setChecklistInput((q.checklist ?? []).join("\n")); setOpen(true) }}><Pencil className="h-3 w-3" /></Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => { if(confirm("Delete?")) remove.mutate(q.id) }}><Trash2 className="h-3 w-3" /></Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{editing ? "Edit" : "Add"} Quality Item</DialogTitle></DialogHeader>
          <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
            <div><Label>Deliverable *</Label><Input className="mt-1" value={form.deliverable} onChange={e => f("deliverable", e.target.value)} /></div>
            <div><Label>Acceptance Criteria</Label><Textarea className="mt-1" rows={2} value={form.acceptance_criteria ?? ""} onChange={e => f("acceptance_criteria", e.target.value)} /></div>
            <div><Label>Checklist (one per line)</Label>
              <Textarea className="mt-1 font-mono text-sm" rows={4} value={checklistInput} onChange={e => { setChecklistInput(e.target.value); f("checklist", e.target.value.split("\n").map(s => s.trim()).filter(Boolean)) }} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Audit Date</Label><Input type="date" className="mt-1" value={form.audit_date ?? ""} onChange={e => f("audit_date", e.target.value || undefined)} /></div>
              <div><Label>Status</Label>
                <Select value={form.status} onValueChange={v => f("status", v)}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>{["pending","pass","fail","waived"].map(s => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div><Label>NCR Description</Label><Textarea className="mt-1" rows={2} value={form.ncr_description ?? ""} onChange={e => f("ncr_description", e.target.value)} /></div>
            <div><Label>Corrective Action</Label><Textarea className="mt-1" rows={2} value={form.corrective_action ?? ""} onChange={e => f("corrective_action", e.target.value)} /></div>
            <div><Label>Responsible</Label><Input className="mt-1" value={form.responsible ?? ""} onChange={e => f("responsible", e.target.value)} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={() => editing ? update.mutate({ id: editing.id, d: form }) : create.mutate(form)} disabled={!form.deliverable}>
              {editing ? "Save" : "Add"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

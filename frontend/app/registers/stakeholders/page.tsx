"use client"
import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { api, type Stakeholder, type StakeholderCreate } from "@/lib/api"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { useToast } from "@/lib/use-toast"
import { Plus, Pencil, Trash2, Users } from "lucide-react"

const empty: StakeholderCreate = { name: "", role: "", organization: "", email: "", power: 3, interest: 3, engagement_level: "neutral", engagement_plan: "", notes: "" }

const ENGAGEMENT_COLORS: Record<string, string> = {
  unaware: "bg-gray-100 text-gray-600", resistant: "bg-red-100 text-red-700",
  neutral: "bg-gray-100 text-gray-600", supportive: "bg-green-100 text-green-700",
  leading: "bg-blue-100 text-blue-700",
}

export default function StakeholdersPage() {
  const qc = useQueryClient()
  const { toast } = useToast()
  const [pid, setPid] = useState<number | null>(null)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Stakeholder | null>(null)
  const [form, setForm] = useState<StakeholderCreate>(empty)

  const { data: projects } = useQuery({ queryKey: ["projects"], queryFn: api.getProjects })
  const { data: stakeholders, isLoading } = useQuery({
    queryKey: ["stakeholders", pid], queryFn: () => api.getStakeholders(pid!), enabled: !!pid,
  })
  const create = useMutation({
    mutationFn: (d: StakeholderCreate) => api.createStakeholder(pid!, d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["stakeholders", pid] }); setOpen(false); toast({ title: "Stakeholder added", variant: "success" as any }) },
  })
  const update = useMutation({
    mutationFn: ({ id, d }: { id: number; d: StakeholderCreate }) => api.updateStakeholder(pid!, id, d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["stakeholders", pid] }); setOpen(false); toast({ title: "Updated", variant: "success" as any }) },
  })
  const remove = useMutation({
    mutationFn: (id: number) => api.deleteStakeholder(pid!, id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["stakeholders", pid] }),
  })

  function f<K extends keyof StakeholderCreate>(k: K, v: StakeholderCreate[K]) { setForm(p => ({ ...p, [k]: v })) }

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-blue-600" />
          <h2 className="font-semibold text-lg">Stakeholder Register</h2>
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
      ) : !stakeholders?.length ? (
        <Card><CardContent className="py-12 text-center"><p className="text-muted-foreground text-sm">No stakeholders yet.</p></CardContent></Card>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b bg-gray-50 text-xs text-muted-foreground text-left">
              {["Name","Role","Organization","Power","Interest","Engagement",""].map(h => <th key={h} className="px-3 py-2.5 font-medium">{h}</th>)}
            </tr></thead>
            <tbody>
              {stakeholders.map(s => (
                <tr key={s.id} className="border-b hover:bg-gray-50">
                  <td className="px-3 py-2.5 font-medium">{s.name}</td>
                  <td className="px-3 py-2.5 text-muted-foreground">{s.role ?? "—"}</td>
                  <td className="px-3 py-2.5 text-muted-foreground">{s.organization ?? "—"}</td>
                  <td className="px-3 py-2.5 text-center">{s.power}/5</td>
                  <td className="px-3 py-2.5 text-center">{s.interest}/5</td>
                  <td className="px-3 py-2.5">
                    <span className={`px-2 py-0.5 rounded-full text-xs capitalize ${ENGAGEMENT_COLORS[s.engagement_level] ?? ""}`}>{s.engagement_level}</span>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setEditing(s); setForm({ ...s }); setOpen(true) }}><Pencil className="h-3 w-3" /></Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => { if(confirm("Delete?")) remove.mutate(s.id) }}><Trash2 className="h-3 w-3" /></Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? "Edit Stakeholder" : "Add Stakeholder"}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Name *</Label><Input className="mt-1" value={form.name} onChange={e => f("name", e.target.value)} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Role</Label><Input className="mt-1" value={form.role ?? ""} onChange={e => f("role", e.target.value)} /></div>
              <div><Label>Organization</Label><Input className="mt-1" value={form.organization ?? ""} onChange={e => f("organization", e.target.value)} /></div>
            </div>
            <div><Label>Email</Label><Input className="mt-1" type="email" value={form.email ?? ""} onChange={e => f("email", e.target.value)} /></div>
            <div className="grid grid-cols-3 gap-3">
              <div><Label>Power (1-5)</Label><Input className="mt-1" type="number" min={1} max={5} value={form.power} onChange={e => f("power", parseInt(e.target.value)||3)} /></div>
              <div><Label>Interest (1-5)</Label><Input className="mt-1" type="number" min={1} max={5} value={form.interest} onChange={e => f("interest", parseInt(e.target.value)||3)} /></div>
              <div><Label>Engagement</Label>
                <Select value={form.engagement_level} onValueChange={v => f("engagement_level", v)}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["unaware","resistant","neutral","supportive","leading"].map(e => <SelectItem key={e} value={e} className="capitalize">{e}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div><Label>Engagement Plan</Label><Textarea className="mt-1" rows={2} value={form.engagement_plan ?? ""} onChange={e => f("engagement_plan", e.target.value)} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={() => editing ? update.mutate({ id: editing.id, d: form }) : create.mutate(form)} disabled={!form.name}>
              {editing ? "Save" : "Add"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

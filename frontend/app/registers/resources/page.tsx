"use client"
import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { api, type Resource, type ResourceCreate } from "@/lib/api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { useToast } from "@/lib/use-toast"
import { Plus, Pencil, Trash2, Users } from "lucide-react"
import { fmtCurrency } from "@/lib/utils"

const empty: ResourceCreate = { name: "", role: "", resource_type: "human", rate: undefined, availability_percent: 100, notes: "" }

export default function ResourcesPage() {
  const qc = useQueryClient()
  const { toast } = useToast()
  const [pid, setPid] = useState<number | null>(null)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Resource | null>(null)
  const [form, setForm] = useState<ResourceCreate>(empty)

  const { data: projects } = useQuery({ queryKey: ["projects"], queryFn: api.getProjects })
  const { data: resources, isLoading } = useQuery({ queryKey: ["resources", pid], queryFn: () => api.getResources(pid!), enabled: !!pid })
  const { data: raci } = useQuery({ queryKey: ["raci", pid], queryFn: () => api.getRACIMatrix(pid!), enabled: !!pid })

  const create = useMutation({ mutationFn: (d: ResourceCreate) => api.createResource(pid!, d), onSuccess: () => { qc.invalidateQueries({ queryKey: ["resources", pid] }); setOpen(false); toast({ title: "Resource added", variant: "success" as any }) } })
  const update = useMutation({ mutationFn: ({ id, d }: { id: number; d: ResourceCreate }) => api.updateResource(pid!, id, d), onSuccess: () => { qc.invalidateQueries({ queryKey: ["resources", pid] }); setOpen(false); toast({ title: "Updated", variant: "success" as any }) } })
  const remove = useMutation({ mutationFn: (id: number) => api.deleteResource(pid!, id), onSuccess: () => qc.invalidateQueries({ queryKey: ["resources", pid] }) })

  function f<K extends keyof ResourceCreate>(k: K, v: ResourceCreate[K]) { setForm(p => ({ ...p, [k]: v })) }

  const raciColors: Record<string, string> = { R: "bg-blue-600 text-white", A: "bg-orange-500 text-white", C: "bg-green-500 text-white", I: "bg-gray-400 text-white" }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-2"><Users className="h-5 w-5 text-blue-600" /><h2 className="font-semibold text-lg">Resources & RACI</h2></div>
        <Select value={pid?.toString() ?? ""} onValueChange={v => setPid(Number(v))}>
          <SelectTrigger className="w-52 h-8 text-sm"><SelectValue placeholder="Select project…" /></SelectTrigger>
          <SelectContent>{projects?.map(p => <SelectItem key={p.id} value={p.id.toString()}>{p.name}</SelectItem>)}</SelectContent>
        </Select>
        {pid && <Button size="sm" onClick={() => { setEditing(null); setForm(empty); setOpen(true) }}><Plus className="h-4 w-4 mr-1" /> Add Resource</Button>}
      </div>

      {!pid ? (
        <Card><CardContent className="py-12 text-center text-muted-foreground text-sm">Select a project</CardContent></Card>
      ) : (
        <>
          {/* Resource table */}
          <Card>
            <CardHeader><CardTitle className="text-base">Team & Resources</CardTitle></CardHeader>
            <CardContent>
              {!resources?.length ? (
                <p className="text-sm text-muted-foreground text-center py-4">No resources yet</p>
              ) : (
                <table className="w-full text-sm">
                  <thead><tr className="border-b text-xs text-muted-foreground">
                    {["Name","Role","Type","Rate","Availability",""].map(h => <th key={h} className="px-3 py-2 text-left font-medium">{h}</th>)}
                  </tr></thead>
                  <tbody>
                    {resources.map(r => (
                      <tr key={r.id} className="border-b hover:bg-gray-50">
                        <td className="px-3 py-2 font-medium">{r.name}</td>
                        <td className="px-3 py-2 text-muted-foreground">{r.role ?? "—"}</td>
                        <td className="px-3 py-2 capitalize">{r.resource_type}</td>
                        <td className="px-3 py-2">{r.rate ? fmtCurrency(r.rate) + "/hr" : "—"}</td>
                        <td className="px-3 py-2">{r.availability_percent}%</td>
                        <td className="px-3 py-2">
                          <div className="flex gap-1">
                            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setEditing(r); setForm({ ...r }); setOpen(true) }}><Pencil className="h-3 w-3" /></Button>
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => { if(confirm("Delete?")) remove.mutate(r.id) }}><Trash2 className="h-3 w-3" /></Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>

          {/* RACI Matrix */}
          {raci && raci.activities.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">RACI Matrix</CardTitle>
                <div className="flex gap-3 text-xs mt-1">
                  {[["R","Responsible"],["A","Accountable"],["C","Consulted"],["I","Informed"]].map(([k, v]) => (
                    <span key={k} className="flex items-center gap-1">
                      <span className={`h-4 w-4 rounded text-center text-[10px] font-bold flex items-center justify-center ${raciColors[k]}`}>{k}</span>
                      {v}
                    </span>
                  ))}
                </div>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="text-sm border-collapse">
                    <thead><tr className="border-b">
                      <th className="px-3 py-2 text-left font-medium text-xs text-muted-foreground min-w-[160px]">Activity / WBS</th>
                      {raci.resources.map(r => <th key={r} className="px-3 py-2 text-center text-xs font-medium">{r}</th>)}
                    </tr></thead>
                    <tbody>
                      {raci.activities.map(act => (
                        <tr key={act} className="border-b hover:bg-gray-50">
                          <td className="px-3 py-2 text-sm font-medium">{act}</td>
                          {raci.resources.map(res => {
                            const role = raci.matrix[act]?.[res]
                            return <td key={res} className="px-3 py-2 text-center">
                              {role ? <span className={`inline-flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold ${raciColors[role] ?? "bg-gray-100"}`}>{role}</span> : <span className="text-muted-foreground text-xs">—</span>}
                            </td>
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? "Edit Resource" : "Add Resource"}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Name *</Label><Input className="mt-1" value={form.name} onChange={e => f("name", e.target.value)} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Role</Label><Input className="mt-1" value={form.role ?? ""} onChange={e => f("role", e.target.value)} /></div>
              <div><Label>Type</Label>
                <Select value={form.resource_type} onValueChange={v => f("resource_type", v)}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>{["human","material","equipment"].map(t => <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Rate ($/hr)</Label><Input type="number" min={0} className="mt-1" value={form.rate ?? ""} onChange={e => f("rate", e.target.value ? parseFloat(e.target.value) : undefined)} /></div>
              <div><Label>Availability %</Label><Input type="number" min={0} max={100} className="mt-1" value={form.availability_percent} onChange={e => f("availability_percent", parseFloat(e.target.value)||100)} /></div>
            </div>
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

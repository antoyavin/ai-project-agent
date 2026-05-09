"use client"
import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { api, type Activity, type ActivityCreate } from "@/lib/api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { useToast } from "@/lib/use-toast"
import { Plus, Trash2, PlayCircle, Calendar } from "lucide-react"
import { fmt } from "@/lib/utils"

const empty: ActivityCreate = { title: "", duration: 1, predecessors: [], is_milestone: false }

export default function SchedulePage() {
  const qc = useQueryClient()
  const { toast } = useToast()
  const [pid, setPid] = useState<number | null>(null)
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState<ActivityCreate>(empty)
  const [cpmResult, setCpmResult] = useState<{ project_duration_days: number; critical_path: string[] } | null>(null)

  const { data: projects } = useQuery({ queryKey: ["projects"], queryFn: api.getProjects })
  const { data: activities, isLoading } = useQuery({
    queryKey: ["activities", pid], queryFn: () => api.getActivities(pid!), enabled: !!pid,
  })

  const create = useMutation({
    mutationFn: (d: ActivityCreate) => api.createActivity(pid!, d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["activities", pid] }); setOpen(false); setForm(empty); toast({ title: "Activity added", variant: "success" as any }) },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  })
  const remove = useMutation({
    mutationFn: (id: number) => api.deleteActivity(pid!, id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["activities", pid] }),
  })
  const cpm = useMutation({
    mutationFn: () => api.computeCPM(pid!),
    onSuccess: (r) => { qc.invalidateQueries({ queryKey: ["activities", pid] }); setCpmResult(r); toast({ title: "CPM computed", variant: "success" as any }) },
    onError: (e: Error) => toast({ title: "CPM Error", description: e.message, variant: "destructive" }),
  })

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-2">
          <Calendar className="h-5 w-5 text-blue-600" />
          <h2 className="font-semibold text-lg">Schedule</h2>
        </div>
        <Select value={pid?.toString() ?? ""} onValueChange={v => { setPid(Number(v)); setCpmResult(null) }}>
          <SelectTrigger className="w-52 h-8 text-sm"><SelectValue placeholder="Select project…" /></SelectTrigger>
          <SelectContent>{projects?.map(p => <SelectItem key={p.id} value={p.id.toString()}>{p.name}</SelectItem>)}</SelectContent>
        </Select>
        {pid && (
          <>
            <Button size="sm" onClick={() => setOpen(true)}><Plus className="h-4 w-4 mr-1" /> Add Activity</Button>
            <Button size="sm" variant="outline" onClick={() => cpm.mutate()} disabled={cpm.isPending || !activities?.length}>
              <PlayCircle className="h-4 w-4 mr-1" />{cpm.isPending ? "Computing…" : "Compute CPM"}
            </Button>
          </>
        )}
      </div>

      {cpmResult && (
        <Card className="bg-blue-50 border-blue-100">
          <CardContent className="p-4">
            <p className="font-semibold text-blue-800 text-sm">CPM Results: {fmt(cpmResult.project_duration_days, 1)} days total duration</p>
            <p className="text-sm text-blue-700 mt-1">Critical Path: {cpmResult.critical_path.join(" → ")}</p>
          </CardContent>
        </Card>
      )}

      {!pid ? (
        <Card><CardContent className="py-12 text-center text-muted-foreground text-sm">Select a project</CardContent></Card>
      ) : isLoading ? (
        <div className="space-y-2">{[1,2,3].map(i => <div key={i} className="h-14 bg-muted animate-pulse rounded-lg" />)}</div>
      ) : !activities?.length ? (
        <Card><CardContent className="py-12 text-center"><p className="text-sm text-muted-foreground mb-3">No activities yet</p><Button size="sm" onClick={() => setOpen(true)}>Add first activity</Button></CardContent></Card>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b bg-gray-50 text-xs text-muted-foreground">
              {["ID","Title","Duration","ES","EF","LS","LF","Float","Critical",""].map(h => <th key={h} className="px-3 py-2.5 font-medium text-left">{h}</th>)}
            </tr></thead>
            <tbody>
              {activities.map(a => (
                <tr key={a.id} className={`border-b hover:bg-gray-50 ${a.is_critical ? "bg-red-50/30" : ""}`}>
                  <td className="px-3 py-2 font-mono text-xs text-blue-600">{a.activity_id}</td>
                  <td className="px-3 py-2 font-medium max-w-[160px] truncate">{a.title}</td>
                  <td className="px-3 py-2 text-center">{a.duration}d</td>
                  <td className="px-3 py-2 text-center text-muted-foreground">{fmt(a.early_start, 1)}</td>
                  <td className="px-3 py-2 text-center text-muted-foreground">{fmt(a.early_finish, 1)}</td>
                  <td className="px-3 py-2 text-center text-muted-foreground">{fmt(a.late_start, 1)}</td>
                  <td className="px-3 py-2 text-center text-muted-foreground">{fmt(a.late_finish, 1)}</td>
                  <td className="px-3 py-2 text-center">{fmt(a.total_float, 1)}</td>
                  <td className="px-3 py-2 text-center">{a.is_critical ? <span className="text-red-600 font-bold">●</span> : <span className="text-muted-foreground">○</span>}</td>
                  <td className="px-3 py-2">
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => { if(confirm("Delete?")) remove.mutate(a.id) }}><Trash2 className="h-3 w-3" /></Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Activity</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Title *</Label><Input className="mt-1" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Duration (days)</Label><Input type="number" min={0.5} step={0.5} className="mt-1" value={form.duration} onChange={e => setForm(f => ({ ...f, duration: parseFloat(e.target.value)||1 }))} /></div>
              <div><Label>Predecessors (IDs)</Label><Input className="mt-1" placeholder="e.g. 1,2" onChange={e => setForm(f => ({ ...f, predecessors: e.target.value.split(",").map(x => parseInt(x.trim())).filter(Boolean) }))} /></div>
            </div>
            <div><Label>Resources</Label><Input className="mt-1" placeholder="Comma-separated names" value={form.resource_names ?? ""} onChange={e => setForm(f => ({ ...f, resource_names: e.target.value }))} /></div>
            <div className="flex items-center gap-2">
              <input type="checkbox" id="ms" checked={form.is_milestone} onChange={e => setForm(f => ({ ...f, is_milestone: e.target.checked }))} />
              <Label htmlFor="ms">Is Milestone (duration = 0)</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={() => create.mutate(form)} disabled={!form.title}>Add</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

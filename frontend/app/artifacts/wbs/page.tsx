"use client"
import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { api, type WBSItem, type WBSItemCreate, type WBSNode } from "@/lib/api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { useToast } from "@/lib/use-toast"
import { Plus, ChevronRight, ChevronDown, Trash2, Sparkles, Network } from "lucide-react"
import ReactMarkdown from "react-markdown"
import { fmtCurrency } from "@/lib/utils"
import { cn } from "@/lib/utils"

const empty: WBSItemCreate = { wbs_code: "", title: "", level: 1, is_work_package: false }

function WBSTreeNode({ node, onDelete, depth = 0 }: { node: WBSNode; onDelete: (id: number) => void; depth?: number }) {
  const [expanded, setExpanded] = useState(true)
  const hasChildren = node.children.length > 0

  return (
    <div>
      <div className={cn("flex items-center gap-2 py-1.5 px-2 rounded hover:bg-gray-50 group", depth === 0 && "font-semibold")} style={{ paddingLeft: `${depth * 20 + 8}px` }}>
        <button onClick={() => setExpanded(e => !e)} className="w-4 h-4 flex items-center justify-center shrink-0">
          {hasChildren ? (expanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />) : <span className="w-3" />}
        </button>
        <span className="text-xs font-mono text-blue-600 shrink-0">{node.wbs_code}</span>
        <span className="text-sm flex-1 truncate">{node.title}</span>
        {node.is_work_package && <span className="text-xs bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded shrink-0">WP</span>}
        {node.estimated_cost && <span className="text-xs text-muted-foreground shrink-0">{fmtCurrency(node.estimated_cost)}</span>}
        <button onClick={() => onDelete(node.id)} className="h-5 w-5 opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:bg-red-50 rounded">
          <Trash2 className="h-3 w-3 mx-auto" />
        </button>
      </div>
      {expanded && hasChildren && (
        <div>{node.children.map(c => <WBSTreeNode key={c.id} node={c} onDelete={onDelete} depth={depth + 1} />)}</div>
      )}
    </div>
  )
}

export default function WBSPage() {
  const qc = useQueryClient()
  const { toast } = useToast()
  const [pid, setPid] = useState<number | null>(null)
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState<WBSItemCreate>(empty)
  const [generated, setGenerated] = useState<string | null>(null)
  const [generating, setGenerating] = useState(false)

  const { data: projects } = useQuery({ queryKey: ["projects"], queryFn: api.getProjects })
  const { data: tree, isLoading } = useQuery({
    queryKey: ["wbs-tree", pid], queryFn: () => api.getWBSTree(pid!), enabled: !!pid,
  })

  const create = useMutation({
    mutationFn: (d: WBSItemCreate) => api.createWBSItem(pid!, d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["wbs-tree", pid] }); setOpen(false); setForm(empty); toast({ title: "WBS item added", variant: "success" as any }) },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  })
  const remove = useMutation({
    mutationFn: (id: number) => api.deleteWBSItem(pid!, id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["wbs-tree", pid] }),
  })

  async function generateWBS() {
    if (!pid) return
    setGenerating(true)
    try {
      const r = await api.generateWBS(pid, false)
      setGenerated(r.content)
    } catch (e: any) {
      toast({ title: "Generation failed", description: e.message, variant: "destructive" })
      console.log(e.message)
    } finally {
      setGenerating(false)
    }
  }

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-2">
          <Network className="h-5 w-5 text-blue-600" />
          <h2 className="font-semibold text-lg">Work Breakdown Structure</h2>
        </div>
        <Select value={pid?.toString() ?? ""} onValueChange={v => setPid(Number(v))}>
          <SelectTrigger className="w-52 h-8 text-sm"><SelectValue placeholder="Select project…" /></SelectTrigger>
          <SelectContent>{projects?.map(p => <SelectItem key={p.id} value={p.id.toString()}>{p.name}</SelectItem>)}</SelectContent>
        </Select>
        {pid && (
          <>
            <Button onClick={() => setOpen(true)} size="sm"><Plus className="h-4 w-4 mr-1" /> Add Item</Button>
            <Button onClick={generateWBS} size="sm" variant="outline" disabled={generating}>
              <Sparkles className="h-4 w-4 mr-1" />{generating ? "Generating…" : "AI Generate"}
            </Button>
          </>
        )}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle className="text-base">WBS Tree</CardTitle></CardHeader>
          <CardContent>
            {!pid ? (
              <p className="text-sm text-muted-foreground">Select a project</p>
            ) : isLoading ? (
              <div className="space-y-2">{[1,2,3,4].map(i => <Skeleton key={i} className="h-8 w-full" />)}</div>
            ) : !tree?.tree.length ? (
              <div className="text-center py-8">
                <p className="text-sm text-muted-foreground mb-3">No WBS items yet</p>
                <Button size="sm" onClick={() => setOpen(true)}>Add first item</Button>
              </div>
            ) : (
              <div className="border rounded-lg overflow-hidden">
                {tree.tree.map(node => <WBSTreeNode key={node.id} node={node} onDelete={id => { if(confirm("Delete?")) remove.mutate(id) }} />)}
              </div>
            )}
          </CardContent>
        </Card>

        {generated && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-base">AI-Generated WBS</CardTitle>
              <Button size="sm" variant="ghost" onClick={() => setGenerated(null)} className="text-xs">Dismiss</Button>
            </CardHeader>
            <Button
                    size="sm"
                    className="ml-2"
                    onClick={async () => {
                      if (!pid) return
                      try {
                        await api.generateWBS(pid, true) // confirm = true
                        toast({ title: "WBS saved", variant: "success" as any })
                        setGenerated(null)
                        qc.invalidateQueries({ queryKey: ["wbs-tree", pid] })
                      } catch (e: any) {
                        toast({ title: "Save failed", description: e.message, variant: "destructive" })
                      }
                    }}
                  >Apply to Project</Button>
            <CardContent>
              <div className="prose text-sm max-h-96 overflow-y-auto">
                <ReactMarkdown>{generated}</ReactMarkdown>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add WBS Item</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><Label>WBS Code *</Label><Input className="mt-1 font-mono" placeholder="1.2.3" value={form.wbs_code} onChange={e => setForm(f => ({ ...f, wbs_code: e.target.value }))} /></div>
              <div><Label>Level</Label><Input type="number" min={1} max={6} className="mt-1" value={form.level} onChange={e => setForm(f => ({ ...f, level: parseInt(e.target.value)||1 }))} /></div>
            </div>
            <div><Label>Title *</Label><Input className="mt-1" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} /></div>
            <div><Label>Description</Label><Input className="mt-1" value={form.description ?? ""} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Est. Cost ($)</Label><Input type="number" className="mt-1" value={form.estimated_cost ?? ""} onChange={e => setForm(f => ({ ...f, estimated_cost: parseFloat(e.target.value)||undefined }))} /></div>
              <div><Label>Est. Duration (days)</Label><Input type="number" className="mt-1" value={form.estimated_duration ?? ""} onChange={e => setForm(f => ({ ...f, estimated_duration: parseFloat(e.target.value)||undefined }))} /></div>
            </div>
            <div className="flex items-center gap-2">
              <input type="checkbox" id="wp" checked={form.is_work_package} onChange={e => setForm(f => ({ ...f, is_work_package: e.target.checked }))} />
              <Label htmlFor="wp">Is Work Package (leaf node)</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={() => create.mutate(form)} disabled={!form.wbs_code || !form.title}>Add</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

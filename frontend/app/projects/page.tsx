"use client"
import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { api, type Project, type ProjectCreate } from "@/lib/api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/lib/use-toast"
import { Plus, Pencil, Trash2, FolderKanban } from "lucide-react"
import { statusColor } from "@/lib/utils"
import Link from "next/link"

const emptyForm: ProjectCreate = { name: "", description: "", status: "active" }

export default function ProjectsPage() {
  const qc = useQueryClient()
  const { toast } = useToast()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Project | null>(null)
  const [form, setForm] = useState<ProjectCreate>(emptyForm)

  const { data: projects, isLoading } = useQuery({ queryKey: ["projects"], queryFn: api.getProjects })

  const create = useMutation({
    mutationFn: (d: ProjectCreate) => api.createProject(d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["projects"] }); setOpen(false); setForm(emptyForm); toast({ title: "Project created", variant: "success" as any }) },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  })

  const update = useMutation({
    mutationFn: ({ id, data }: { id: number; data: ProjectCreate }) => api.updateProject(id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["projects"] }); setOpen(false); setEditing(null); toast({ title: "Project updated", variant: "success" as any }) },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  })

  const remove = useMutation({
    mutationFn: (id: number) => api.deleteProject(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["projects"] }); toast({ title: "Project deleted" }) },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  })

  function openCreate() { setEditing(null); setForm(emptyForm); setOpen(true) }
  function openEdit(p: Project) { setEditing(p); setForm({ name: p.name, description: p.description ?? "", status: p.status }); setOpen(true) }
  function submit() { editing ? update.mutate({ id: editing.id, data: form }) : create.mutate(form) }

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">Projects</h2>
          <p className="text-sm text-muted-foreground">{projects?.length ?? 0} total projects</p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4 mr-2" /> New Project
        </Button>
      </div>

      {isLoading ? (
        <div className="grid gap-3">
          {[1,2,3].map(i => <Skeleton key={i} className="h-20 w-full rounded-lg" />)}
        </div>
      ) : !projects?.length ? (
        <Card>
          <CardContent className="py-16 text-center">
            <FolderKanban className="h-12 w-12 mx-auto text-muted-foreground/30 mb-4" />
            <p className="font-medium text-muted-foreground">No projects yet</p>
            <Button onClick={openCreate} className="mt-4">Create first project</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {projects.map(p => (
            <Card key={p.id} className="hover:shadow-sm transition-shadow">
              <CardContent className="p-4 flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-medium text-sm truncate">{p.name}</h3>
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${statusColor(p.status)}`}>
                      {p.status.replace("_", " ")}
                    </span>
                  </div>
                  {p.description && <p className="text-xs text-muted-foreground line-clamp-1">{p.description}</p>}
                  <p className="text-xs text-muted-foreground mt-1">Created {new Date(p.created_at).toLocaleDateString()}</p>
                </div>
                <div className="flex items-center gap-1 ml-4 shrink-0">
                  <Link href={`/assistant?pid=${p.id}`}>
                    <Button variant="ghost" size="sm" className="text-xs">Assistant</Button>
                  </Link>
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(p)}>
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive"
                    onClick={() => { if (confirm(`Delete "${p.name}"?`)) remove.mutate(p.id) }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Project" : "New Project"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Name *</Label>
              <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Project name" className="mt-1" />
            </div>
            <div>
              <Label>Description</Label>
              <Textarea value={form.description ?? ""} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Brief description" className="mt-1" rows={3} />
            </div>
            <div>
              <Label>Status</Label>
              <Select value={form.status} onValueChange={v => setForm(f => ({ ...f, status: v }))}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="on_hold">On Hold</SelectItem>
                  <SelectItem value="closed">Closed</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={submit} disabled={!form.name || create.isPending || update.isPending}>
              {editing ? "Save Changes" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

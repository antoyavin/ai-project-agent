"use client"
import { useState, useEffect } from "react"
import { useQuery, useMutation } from "@tanstack/react-query"
import { api, type Charter } from "@/lib/api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/lib/use-toast"
import { Save, Sparkles, FileText, ChevronDown } from "lucide-react"
import ReactMarkdown from "react-markdown"

export default function CharterPage() {
  const { toast } = useToast()
  const [pid, setPid] = useState<number | null>(null)
  const [form, setForm] = useState<Partial<Charter>>({})
  const [generated, setGenerated] = useState<string | null>(null)
  const [generating, setGenerating] = useState(false)
  const [tab, setTab] = useState<"form" | "preview">("form")

  const { data: projects } = useQuery({ queryKey: ["projects"], queryFn: api.getProjects })
  const { data: charter, refetch } = useQuery({
    queryKey: ["charter", pid], queryFn: () => api.getCharter(pid!), enabled: !!pid,
  })

  useEffect(() => { if (charter) setForm(charter) }, [charter])

  const save = useMutation({
    mutationFn: (d: Partial<Charter>) => api.saveCharter(pid!, d),
    onSuccess: () => { refetch(); toast({ title: "Charter saved", variant: "success" as any }) },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  })

  async function generate() {
    if (!pid) return
    setGenerating(true)
    try {
      const r = await api.generateCharter(pid)
      setGenerated(r.content)
      setForm(f => ({ ...f, content_md: r.content }))
      toast({ title: "Charter generated", variant: "success" as any })
    } catch (e: any) {
      toast({ title: "Generation failed", description: e.message, variant: "destructive" })
    } finally {
      setGenerating(false)
    }
  }

  function f<K extends keyof Charter>(k: K, v: Charter[K]) { setForm(prev => ({ ...prev, [k]: v })) }

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-blue-600" />
          <h2 className="font-semibold text-lg">Project Charter</h2>
          {charter && <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">v{charter.version}</span>}
        </div>
        <Select value={pid?.toString() ?? ""} onValueChange={v => setPid(Number(v))}>
          <SelectTrigger className="w-52 h-8 text-sm"><SelectValue placeholder="Select project…" /></SelectTrigger>
          <SelectContent>{projects?.map(p => <SelectItem key={p.id} value={p.id.toString()}>{p.name}</SelectItem>)}</SelectContent>
        </Select>
        {pid && (
          <>
            <Button size="sm" variant="outline" onClick={generate} disabled={generating}>
              <Sparkles className="h-4 w-4 mr-1" />{generating ? "Generating…" : "AI Generate"}
            </Button>
            <Button size="sm" onClick={() => save.mutate(form)} disabled={save.isPending}>
              <Save className="h-4 w-4 mr-1" />{save.isPending ? "Saving…" : "Save"}
            </Button>
          </>
        )}
        {pid && (
          <div className="ml-auto flex rounded-lg border overflow-hidden">
            <button onClick={() => setTab("form")} className={`px-3 py-1 text-xs ${tab === "form" ? "bg-blue-600 text-white" : "hover:bg-gray-50"}`}>Edit</button>
            <button onClick={() => setTab("preview")} className={`px-3 py-1 text-xs ${tab === "preview" ? "bg-blue-600 text-white" : "hover:bg-gray-50"}`}>Preview</button>
          </div>
        )}
      </div>

      {!pid ? (
        <Card><CardContent className="py-12 text-center text-muted-foreground text-sm">Select a project to view/edit its charter</CardContent></Card>
      ) : tab === "preview" && form.content_md ? (
        <Card>
          <CardContent className="p-6">
            <div className="prose max-w-none"><ReactMarkdown>{form.content_md}</ReactMarkdown></div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid lg:grid-cols-2 gap-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Project Details</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div><Label>Objectives</Label><Textarea className="mt-1" rows={3} placeholder="SMART project objectives…" value={form.objectives ?? ""} onChange={e => f("objectives", e.target.value)} /></div>
              <div><Label>Scope (In Scope)</Label><Textarea className="mt-1" rows={2} value={form.scope ?? ""} onChange={e => f("scope", e.target.value)} /></div>
              <div><Label>Out of Scope</Label><Textarea className="mt-1" rows={2} value={form.out_of_scope ?? ""} onChange={e => f("out_of_scope", e.target.value)} /></div>
              <div><Label>Deliverables</Label><Textarea className="mt-1" rows={2} value={form.deliverables ?? ""} onChange={e => f("deliverables", e.target.value)} /></div>
              <div><Label>Success Criteria</Label><Textarea className="mt-1" rows={2} value={form.success_criteria ?? ""} onChange={e => f("success_criteria", e.target.value)} /></div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-base">Constraints & Info</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div><Label>Constraints</Label><Textarea className="mt-1" rows={2} value={form.constraints ?? ""} onChange={e => f("constraints", e.target.value)} /></div>
              <div><Label>Assumptions</Label><Textarea className="mt-1" rows={2} value={form.assumptions ?? ""} onChange={e => f("assumptions", e.target.value)} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Sponsor</Label><Input className="mt-1" value={form.sponsor ?? ""} onChange={e => f("sponsor", e.target.value)} /></div>
                <div><Label>Budget Estimate ($)</Label><Input type="number" className="mt-1" value={form.budget_estimate ?? ""} onChange={e => f("budget_estimate", parseFloat(e.target.value)||undefined)} /></div>
              </div>
              <div><Label>Timeline</Label><Input className="mt-1" placeholder="e.g. Q3 2025 — Q2 2026" value={form.timeline ?? ""} onChange={e => f("timeline", e.target.value)} /></div>
              {generated && (
                <div className="mt-2">
                  <Label>AI-Generated Content</Label>
                  <div className="mt-1 max-h-40 overflow-y-auto bg-blue-50 rounded p-2 text-xs prose">
                    <ReactMarkdown>{generated}</ReactMarkdown>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}

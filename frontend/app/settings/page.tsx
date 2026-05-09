"use client"
import { useState, useEffect } from "react"
import { useQuery, useMutation } from "@tanstack/react-query"
import { api, type LLMSettings } from "@/lib/api"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/lib/use-toast"
import { Settings2, Wifi, WifiOff, CheckCircle2, XCircle, Loader2 } from "lucide-react"

export default function SettingsPage() {
  const { toast } = useToast()
  const [form, setForm] = useState<Partial<LLMSettings>>({})
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null)

  const { data: settings, isLoading } = useQuery({
    queryKey: ["llm-settings"],
    queryFn: api.getLLMSettings,
  })

  useEffect(() => {
    if (settings) setForm({ ...settings, api_key: "" })
  }, [settings])

  const save = useMutation({
    mutationFn: (d: Partial<LLMSettings>) => api.updateLLMSettings(d),
    onSuccess: () => toast({ title: "Settings saved", variant: "success" as any }),
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  })

  async function testConnection() {
    setTesting(true)
    setTestResult(null)
    try {
      const r = await api.testLLMConnection()
      setTestResult({ ok: r.ok, message: r.ok ? `OK — ${r.response ?? "Connected"}` : r.error ?? "Failed" })
    } catch (e: any) {
      setTestResult({ ok: false, message: e.message })
    } finally {
      setTesting(false)
    }
  }

  const isOllama = form.provider === "ollama"

  return (
    <div className="p-6 max-w-2xl space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Settings2 className="h-5 w-5 text-blue-600" />
            <CardTitle>LLM Configuration</CardTitle>
          </div>
          <CardDescription>
            Configure the AI provider. Environment variables override these settings.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {isLoading ? (
            <div className="space-y-3">
              {[1,2,3,4].map(i => <div key={i} className="h-10 bg-muted animate-pulse rounded" />)}
            </div>
          ) : (
            <>
              <div>
                <Label>Provider</Label>
                <Select value={form.provider ?? "openai_compatible"} onValueChange={v => setForm(f => ({ ...f, provider: v }))}>
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="openai_compatible">OpenAI-Compatible (OpenAI, Azure, Groq, Together, etc.)</SelectItem>
                    <SelectItem value="ollama">Ollama (Local)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Base URL</Label>
                <Input
                  value={form.base_url ?? ""}
                  onChange={e => setForm(f => ({ ...f, base_url: e.target.value }))}
                  placeholder={isOllama ? "http://localhost:11434" : "https://api.openai.com/v1"}
                  className="mt-1 font-mono text-sm"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  {isOllama
                    ? "Ollama server base URL (must be running locally or remotely)"
                    : "Any OpenAI-compatible API base URL. Omit /chat/completions."}
                </p>
              </div>

              {!isOllama && (
                <div>
                  <Label>API Key</Label>
                  <Input
                    type="password"
                    value={form.api_key ?? ""}
                    onChange={e => setForm(f => ({ ...f, api_key: e.target.value }))}
                    placeholder={settings?.api_key ? "•••••• (unchanged if empty)" : "sk-..."}
                    className="mt-1 font-mono text-sm"
                  />
                  <p className="text-xs text-muted-foreground mt-1">Leave blank to keep existing key.</p>
                </div>
              )}

              <div>
                <Label>Model</Label>
                <Input
                  value={form.model ?? ""}
                  onChange={e => setForm(f => ({ ...f, model: e.target.value }))}
                  placeholder={isOllama ? "llama3, mistral, qwen2.5…" : "gpt-4o-mini, gpt-4o…"}
                  className="mt-1 font-mono text-sm"
                />
              </div>

              <div>
                <Label>Temperature <span className="text-muted-foreground font-normal">({form.temperature ?? 0.3})</span></Label>
                <input
                  type="range" min={0} max={1} step={0.05}
                  value={form.temperature ?? 0.3}
                  onChange={e => setForm(f => ({ ...f, temperature: parseFloat(e.target.value) }))}
                  className="mt-2 w-full accent-blue-600"
                />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Precise (0)</span>
                  <span>Creative (1)</span>
                </div>
              </div>

              {/* Test result */}
              {testResult && (
                <div className={`flex items-start gap-2 rounded-lg p-3 ${testResult.ok ? "bg-green-50 border border-green-200" : "bg-red-50 border border-red-200"}`}>
                  {testResult.ok
                    ? <CheckCircle2 className="h-4 w-4 text-green-600 shrink-0 mt-0.5" />
                    : <XCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />}
                  <p className={`text-sm ${testResult.ok ? "text-green-800" : "text-red-800"}`}>{testResult.message}</p>
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <Button onClick={() => save.mutate(form)} disabled={save.isPending}>
                  {save.isPending ? "Saving…" : "Save Settings"}
                </Button>
                <Button variant="outline" onClick={testConnection} disabled={testing}>
                  {testing
                    ? <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Testing…</>
                    : <><Wifi className="h-4 w-4 mr-2" /> Test Connection</>}
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Info card */}
      <Card className="bg-blue-50 border-blue-100">
        <CardContent className="p-4 text-sm text-blue-800 space-y-2">
          <p className="font-semibold">Environment Variable Overrides</p>
          <p>These env vars take priority over UI settings:</p>
          <pre className="text-xs bg-blue-100 p-3 rounded font-mono overflow-x-auto">{`LLM_PROVIDER=openai_compatible
LLM_BASE_URL=https://api.openai.com/v1
LLM_API_KEY=sk-...
LLM_MODEL=gpt-4o-mini
LLM_TEMPERATURE=0.3`}</pre>
          <p className="text-xs">For Ollama: set <code className="bg-blue-100 px-1 rounded">LLM_PROVIDER=ollama</code> and <code className="bg-blue-100 px-1 rounded">LLM_BASE_URL=http://localhost:11434</code></p>
        </CardContent>
      </Card>
    </div>
  )
}

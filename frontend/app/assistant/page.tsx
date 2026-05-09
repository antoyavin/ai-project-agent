"use client"
import { useState, useRef, useEffect } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { api } from "@/lib/api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { useToast } from "@/lib/use-toast"
import { Send, Trash2, Bot, User, Sparkles } from "lucide-react"
import ReactMarkdown from "react-markdown"
import { cn } from "@/lib/utils"

const SUGGESTIONS = [
  "Analyze EVM metrics and recommend corrective actions",
  "Generate a project charter draft",
  "Identify top 5 risks for this project",
  "Create a WBS based on the project scope",
  "Review requirements completeness",
]

export default function AssistantPage() {
  const qc = useQueryClient()
  const { toast } = useToast()
  const [pid, setPid] = useState<number | null>(null)
  const [input, setInput] = useState("")
  const [sending, setSending] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  const { data: projects } = useQuery({ queryKey: ["projects"], queryFn: api.getProjects })
  const { data: history, isLoading: historyLoading } = useQuery({
    queryKey: ["chat-history", pid],
    queryFn: () => api.getChatHistory(pid!),
    enabled: !!pid,
    refetchInterval: false,
  })

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }) }, [history])

  const clear = useMutation({
    mutationFn: () => api.clearHistory(pid!),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["chat-history", pid] }) },
  })

  async function send(message?: string) {
    const msg = message ?? input.trim()
    if (!pid || !msg) return
    setInput("")
    setSending(true)
    try {
      // Optimistic update
      qc.setQueryData(["chat-history", pid], (old: any[]) => [
        ...(old ?? []),
        { id: -1, role: "user", content: msg, created_at: new Date().toISOString() },
        { id: -2, role: "assistant", content: "Thinking…", created_at: new Date().toISOString() },
      ])
      await api.sendMessage(pid, msg)
      await qc.invalidateQueries({ queryKey: ["chat-history", pid] })
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" })
      qc.invalidateQueries({ queryKey: ["chat-history", pid] })
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="flex flex-col h-[calc(100vh-3.5rem)]">
      {/* Header / project selector */}
      <div className="flex items-center gap-4 px-6 py-3 border-b bg-white shrink-0">
        <Bot className="h-5 w-5 text-blue-600" />
        <span className="font-semibold text-sm">PMBOK AI Assistant</span>
        <Select value={pid?.toString() ?? ""} onValueChange={v => setPid(Number(v))}>
          <SelectTrigger className="w-52 h-8 text-sm">
            <SelectValue placeholder="Select project…" />
          </SelectTrigger>
          <SelectContent>
            {projects?.map(p => <SelectItem key={p.id} value={p.id.toString()}>{p.name}</SelectItem>)}
          </SelectContent>
        </Select>
        {pid && (
          <Button variant="ghost" size="icon" className="h-8 w-8 ml-auto text-muted-foreground"
            onClick={() => { if (confirm("Clear chat history?")) clear.mutate() }}>
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        {!pid ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <Bot className="h-16 w-16 text-blue-200 mb-4" />
            <h3 className="text-lg font-semibold text-muted-foreground">Select a project to start</h3>
            <p className="text-sm text-muted-foreground mt-1">The assistant will use your project data to provide grounded advice.</p>
          </div>
        ) : historyLoading ? (
          <div className="space-y-4">
            {[1,2,3].map(i => <Skeleton key={i} className="h-16 w-2/3" />)}
          </div>
        ) : !history?.length ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <Sparkles className="h-12 w-12 text-blue-300 mb-4" />
            <h3 className="font-semibold text-muted-foreground">How can I help with your project?</h3>
            <p className="text-xs text-muted-foreground mt-1 mb-6">I can generate artifacts, analyze EVM, review risks, and more.</p>
            <div className="flex flex-wrap gap-2 justify-center max-w-lg">
              {SUGGESTIONS.map(s => (
                <button key={s} onClick={() => send(s)}
                  className="text-xs px-3 py-1.5 rounded-full border border-blue-200 text-blue-700 bg-blue-50 hover:bg-blue-100 transition-colors">
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {history.map(msg => (
              <div key={msg.id} className={cn("flex gap-3", msg.role === "user" ? "flex-row-reverse" : "")}>
                <div className={cn(
                  "h-8 w-8 rounded-full flex items-center justify-center shrink-0 mt-1",
                  msg.role === "user" ? "bg-blue-600 text-white" : "bg-gray-100"
                )}>
                  {msg.role === "user" ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4 text-gray-600" />}
                </div>
                <div className={cn(
                  "max-w-[75%] rounded-2xl px-4 py-3 text-sm",
                  msg.role === "user"
                    ? "bg-blue-600 text-white rounded-tr-sm"
                    : "bg-white border shadow-sm rounded-tl-sm"
                )}>
                  {msg.role === "assistant" ? (
                    <div className="prose prose-sm max-w-none">
                      <ReactMarkdown>{msg.content}</ReactMarkdown>
                    </div>
                  ) : (
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  )}
                  <p className={cn("text-xs mt-1.5 opacity-60", msg.role === "user" ? "text-right" : "")}>
                    {new Date(msg.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </p>
                </div>
              </div>
            ))}
            <div ref={bottomRef} />
          </>
        )}
      </div>

      {/* Input area */}
      {pid && (
        <div className="border-t bg-white p-4 shrink-0">
          <div className="flex gap-2">
            <Textarea
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send() } }}
              placeholder="Ask anything about your project… (Enter to send, Shift+Enter for newline)"
              className="resize-none min-h-[40px] max-h-32"
              rows={1}
              disabled={sending}
            />
            <Button onClick={() => send()} disabled={!input.trim() || sending} className="shrink-0">
              <Send className="h-4 w-4" />
            </Button>
          </div>
          <p className="text-xs text-muted-foreground mt-1 text-center">
            AI uses live project data. Verify generated content before use.
          </p>
        </div>
      )}
    </div>
  )
}

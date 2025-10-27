import React, { useEffect, useMemo, useRef, useState } from "react"
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Separator } from "@/components/ui/separator"
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/components/ui/tabs"
import {
  MessageSquare,
  Bot,
  Cpu,
  Database,
  Paperclip,
  Send,
  Play,
  Square,
  PlugZap,
  FileSearch,
  Wrench,
  Info,
  CheckCircle2,
  XCircle,
} from "lucide-react"

// ————————————————————————————————————————
// Mini RAG engine — in‑memory (demo only)
// ————————————————————————————————————————

type Doc = { id: string; title: string; text: string }

type Chunk = { id: string; docId: string; text: string; vector: number[] }

type Msg = { id: string; role: "user" | "assistant" | "tool"; content: string }

const DEMO_DOCS: Doc[] = [
  { id: "D1", title: "الواجهات النجديّة", text: "تعتمد الواجهات النجديّة على بساطة التكوين وتكرار الفتحات الصغيرة واستخدام المشربيات للظل." },
  { id: "D2", title: "الأفنية الداخلية", text: "الأفنية عنصر محوري للتهوية والإضاءة وتُحسّن الراحة الحرارية خاصة في المناخ الحار الجاف." },
  { id: "D3", title: "الظل والمعالجات", text: "تعميق الرواشين والبروزات يوفر ظلًا للأروقة الغربية ويقلل الكسب الحراري نهارًا." },
  { id: "D4", title: "المواد المحلية", text: "استخدام الحجر المحلي والطين المعالج ينسجم مع الهوية ويُحسّن الأداء الحراري للجدران." },
  { id: "D5", title: "نِسب الفتحات", text: "تُنصح نسب فتحات أقل على الواجهات الجنوبية وزيادتها شمالًا لضوء منتظم بدون إبهار." },
]

// simple, deterministic pseudo‑embedding → vector of fixed dim
function embed(text: string, dim = 48): number[] {
  const v = new Array(dim).fill(0)
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    v[i % dim] += (c % 31) / 31 // normalize roughly
  }
  // L2 normalize
  const norm = Math.sqrt(v.reduce((s, x) => s + x * x, 0)) || 1
  return v.map((x) => x / norm)
}

function cosine(a: number[], b: number[]) {
  let s = 0
  for (let i = 0; i < a.length; i++) s += a[i] * (b[i] || 0)
  return s // already normalized
}

function chunkText(text: string, size = 220, overlap = 40): string[] {
  const out: string[] = []
  let i = 0
  while (i < text.length) {
    const seg = text.slice(i, i + size)
    if (seg.trim().length) out.push(seg)
    i += size - overlap
  }
  return out
}

// ————————————————————————————————————————
// Demo store (in‑memory)
// ————————————————————————————————————————

function buildIndex(docs: Doc[], size = 220, overlap = 40): Chunk[] {
  const chunks: Chunk[] = []
  for (const d of docs) {
    const parts = chunkText(d.text, size, overlap)
    parts.forEach((p, j) => {
      const id = `${d.id}#${j + 1}`
      chunks.push({ id, docId: d.id, text: p, vector: embed(p) })
    })
  }
  return chunks
}

function topK(query: string, chunks: Chunk[], k = 3): Chunk[] {
  const qv = embed(query)
  const scored = chunks.map((c) => ({ c, score: cosine(qv, c.vector) }))
  return scored.sort((a, b) => b.score - a.score).slice(0, k).map((x) => x.c)
}

// streaming helper — simulates SSE/token stream
async function streamText(text: string, cb: (token: string) => void, delay = 18) {
  const tokens = text.split(/(\s+)/)
  for (const t of tokens) {
    await new Promise((r) => setTimeout(r, delay))
    cb(t)
  }
}

// ————————————————————————————————————————
// DEV tests (inline) — visible on page
// ————————————————————————————————————————
interface TestCase { name: string; run: () => boolean }
const DEV_TESTS: TestCase[] = [
  { name: "Chunking produces no empty segments", run: () => chunkText("abc".repeat(20)).every((x) => x.trim().length > 0) },
  { name: "Embedding is normalized", run: () => Math.abs(1 - embed("test").reduce((s, x) => s + x * x, 0)) < 1e-6 },
  { name: "Top‑K returns ≤ K", run: () => topK("ظل", buildIndex(DEMO_DOCS), 3).length === 3 },
  { name: "Best match is relevant", run: () => /ظل|رواشين/.test(topK("ظل الأروقة", buildIndex(DEMO_DOCS), 1)[0].text) },
]

// ————————————————————————————————————————
// Component
// ————————————————————————————————————————
export default function DeepProcessingAndChat() {
  const [docs, setDocs] = useState<Doc[]>(DEMO_DOCS)
  const [size, setSize] = useState(220)
  const [overlap, setOverlap] = useState(40)
  const [index, setIndex] = useState<Chunk[]>(() => buildIndex(DEMO_DOCS, size, overlap))
  const [jobRunning, setJobRunning] = useState(false)
  const [jobPct, setJobPct] = useState(0)

  const [useRag, setUseRag] = useState(true)
  const [model, setModel] = useState("GPT‑4o")
  const [sysPrompt, setSysPrompt] = useState("أنت مساعد معماري يجيب بإيجاز ويدعم الإجابة بمقتطفات مرجعية عند الحاجة.")

  const [chat, setChat] = useState<Msg[]>([{
    id: "m1", role: "assistant", content: "مرحبًا! اطرح سؤالك وسأستعين بالمراجع عند الحاجة." }])
  const inputRef = useRef<HTMLInputElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)

  // rebuild index on params change
  useEffect(() => { setIndex(buildIndex(docs, size, overlap)) }, [docs, size, overlap])

  useEffect(() => { boxRef.current?.scrollTo({ top: boxRef.current.scrollHeight, behavior: "smooth" }) }, [chat])

  // pipeline simulation
  async function runIngest(raw: string) {
    if (!raw.trim()) return
    setJobRunning(true)
    setJobPct(5)
    // 1) Ingest
    await sleep(250); setJobPct(20)
    // 2) Chunk
    const parts = chunkText(raw, size, overlap)
    await sleep(250); setJobPct(45)
    // 3) Embed
    const newDoc: Doc = { id: `U-${Date.now()}`, title: raw.slice(0, 18) + (raw.length > 18 ? "…" : ""), text: raw }
    const newChunks = parts.map((p, j) => ({ id: `${newDoc.id}#${j + 1}`, docId: newDoc.id, text: p, vector: embed(p) }))
    await sleep(250); setJobPct(70)
    // 4) Upsert
    setDocs((d) => [newDoc, ...d])
    setIndex((idx) => [...newChunks, ...idx])
    await sleep(300); setJobPct(100)
    await sleep(200); setJobRunning(false); setJobPct(0)
  }

  async function onSend() {
    const q = inputRef.current?.value || ""
    if (!q.trim()) return
    // push user msg
    const uid = `u-${Date.now()}`
    setChat((c) => [...c, { id: uid, role: "user", content: q }])
    if (inputRef.current) inputRef.current.value = ""

    // prepare context
    let context: Chunk[] = []
    if (useRag) context = topK(q, index, 3)

    // tool log message
    const toolText = useRag
      ? `🔧 search_library → top3: ${context.map((c) => `${c.docId}(${c.id.split('#')[1]})`).join(", ")}`
      : "(RAG معطل)"
    const tid = `t-${Date.now()}`
    setChat((c) => [...c, { id: tid, role: "tool", content: toolText }])

    // craft assistant reply (simulate)
    const draft = composeAnswer(q, sysPrompt, context)
    const aid = `a-${Date.now()}`
    setChat((c) => [...c, { id: aid, role: "assistant", content: "" }])

    await streamText(draft, (tok) => {
      setChat((c) => c.map((m) => (m.id === aid ? { ...m, content: (m.content + tok) } : m)))
    })
  }

  return (
    <main dir="rtl" className="min-h-dvh bg-[radial-gradient(70%_60%_at_100%_0%,rgba(34,101,86,0.08),transparent),radial-gradient(60%_50%_at_0%_100%,rgba(206,120,132,0.08),transparent)]">
      <div className="mx-auto max-w-[1400px] px-4 py-4 lg:py-6">
        {/* Header */}
        <header className="rounded-2xl border border-white/40 bg-white/60 p-3 backdrop-blur">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2">
              <div className="size-9 rounded-xl bg-emerald-600/90 text-white grid place-content-center shadow-sm">
                <Cpu className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm text-emerald-900/80">Sima AI</p>
                <h1 className="font-semibold leading-tight">المعالجة العميقة + الشات العميق</h1>
              </div>
            </div>
            <div className="ms-auto flex items-center gap-2">
              <div className="hidden items-center gap-2 rounded-xl border bg-white/70 p-2 lg:flex">
                <span className="text-sm">النموذج:</span>
                <select value={model} onChange={(e)=>setModel(e.target.value)} className="rounded-xl border bg-white/80 p-2">
                  <option>GPT‑4o</option>
                  <option>Llama 3.1‑70B</option>
                  <option>Claude 3.5</option>
                </select>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary" className="gap-2 rounded-xl bg-white/80"><Wrench className="h-4 w-4"/>التكوين</Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-80">
                  <DropdownMenuLabel>System Prompt</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <div className="p-2">
                    <Textarea value={sysPrompt} onChange={(e)=>setSysPrompt(e.target.value)} className="min-h-[100px] bg-white/80" />
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <label className="flex w-full cursor-pointer items-center justify-between gap-2">
                      <span>استخدام المكتبة كمرجع (RAG)</span>
                      <Switch checked={useRag} onCheckedChange={(v)=>setUseRag(!!v)} />
                    </label>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </header>

        <section className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left: Deep Processing */}
          <aside className="lg:col-span-4 space-y-3">
            <Card className="rounded-2xl border-white/40 bg-white/60 backdrop-blur">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2"><Database className="h-4 w-4"/>بناء الفهرس (RAG)</CardTitle>
                <CardDescription>تقسيم → تضمين → إيداع</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <label className="rounded-xl border bg-white/70 p-2">حجم المقطع (حروف)
                    <Input type="number" value={size} min={80} max={800} onChange={(e)=>setSize(parseInt(e.target.value||"220",10))} className="mt-1 bg-white/80" />
                  </label>
                  <label className="rounded-xl border bg-white/70 p-2">تداخل
                    <Input type="number" value={overlap} min={0} max={200} onChange={(e)=>setOverlap(parseInt(e.target.value||"40",10))} className="mt-1 bg-white/80" />
                  </label>
                </div>
                <Textarea id="ingest" placeholder="ألصق نصًا (مقتطف من دليل/مخطط/مذكرة)…" className="min-h-[120px] bg-white/80" />
              </CardContent>
              <CardFooter className="flex items-center gap-2">
                <Button className="rounded-xl gap-2" onClick={()=>{
                  const raw = (document.getElementById("ingest") as HTMLTextAreaElement)?.value || ""
                  runIngest(raw)
                }}><Play className="h-4 w-4"/>بدء المعالجة</Button>
                {jobRunning ? (
                  <Badge variant="secondary" className="rounded-xl">جارٍ… {jobPct}%</Badge>
                ) : (
                  <Badge variant="outline" className="rounded-xl">جاهز</Badge>
                )}
              </CardFooter>
            </Card>

            <Card className="rounded-2xl border-white/40 bg-white/60 backdrop-blur">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2"><FileSearch className="h-4 w-4"/>المراجع الحالية</CardTitle>
                <CardDescription>عدد الوثائق: {docs.length} • المقاطع: {index.length}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {docs.slice(0,6).map((d)=> (
                  <div key={d.id} className="rounded-xl border bg-white/70 p-2">
                    <div className="flex items-center justify-between"><span className="font-medium">{d.title}</span><Badge variant="secondary" className="rounded-xl">{index.filter(c=>c.docId===d.id).length} مقطع</Badge></div>
                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{d.text}</p>
                  </div>
                ))}
                {docs.length>6 && <p className="text-xs text-muted-foreground">…و{docs.length-6} أخرى</p>}
              </CardContent>
            </Card>

            {/* Dev tests */}
            <Card className="rounded-2xl border-white/40 bg-white/60 backdrop-blur">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2"><PlugZap className="h-4 w-4"/>اختبارات Dev</CardTitle>
                <CardDescription>سلوك التقطيع/التضمين/الاسترجاع</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {DEV_TESTS.map((t, i)=>{
                  let ok = false
                  try { ok = !!t.run() } catch {}
                  return (
                    <div key={i} className={`flex items-center justify-between rounded-xl border p-2 ${ok?"border-emerald-200 bg-emerald-50":"border-red-200 bg-red-50"}`}>
                      <span className="text-sm">{t.name}</span>
                      {ok ? <CheckCircle2 className="h-4 w-4 text-emerald-600"/> : <XCircle className="h-4 w-4 text-red-600"/>}
                    </div>
                  )
                })}
              </CardContent>
            </Card>
          </aside>

          {/* Right: Deep Chat */}
          <div className="lg:col-span-8 space-y-3">
            <Card className="rounded-2xl border-white/40 bg-white/60 backdrop-blur">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2"><MessageSquare className="h-4 w-4"/>الشات العميق</CardTitle>
                <CardDescription>مدعوم بـ RAG واختياريًا Tool‑Calls</CardDescription>
              </CardHeader>
              <CardContent>
                <div ref={boxRef} className="h-[420px] overflow-y-auto rounded-xl border bg-white/60 p-3">
                  {chat.map((m)=> (
                    <div key={m.id} className={`mb-2 flex ${m.role==="user"?"justify-end":"justify-start"}`}>
                      <div className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm shadow-sm ${m.role==="user"?"bg-emerald-600 text-white":"bg-white"}`}>
                        <div className="mb-1 flex items-center gap-2 text-xs opacity-70">
                          {m.role==="assistant" && <Bot className="h-3.5 w-3.5"/>}
                          {m.role==="tool" && <Wrench className="h-3.5 w-3.5"/>}
                          <span>{m.role}</span>
                        </div>
                        <div className="whitespace-pre-wrap leading-relaxed">{m.content}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
              <CardFooter className="flex items-center gap-2">
                <Input ref={inputRef} placeholder="اكتب سؤالك…" className="bg-white/80"/>
                <Button onClick={onSend} className="rounded-xl gap-2"><Send className="h-4 w-4"/>إرسال</Button>
              </CardFooter>
            </Card>

            {/* Notes */}
            <Card className="rounded-2xl border-white/40 bg-white/60 backdrop-blur">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2"><Info className="h-4 w-4"/>ملاحظات تنفيذية</CardTitle>
                <CardDescription>جاهز للربط بـ SSE/Tools/pgvector</CardDescription>
              </CardHeader>
              <CardContent className="text-sm space-y-2">
                <ul className="list-disc ps-5">
                  <li>البث الحي للردود عبر <b>SSE</b> (EventSource) أو WebSockets — هذه الصفحة تستخدم محاكاة بث، ويمكن استبدال الدالة <code>streamText</code> بمصدر SSE.</li>
                  <li>الفهرس الحالي في الذاكرة؛ للبيئة الحقيقية يُنصح بـ <b>pgvector</b> أو Qdrant/Milvus مع تشابه جيبي (Cosine).</li>
                  <li>استدعاء الأدوات (Function/Tool Calling) لإحضار بيانات المشروع/الطقس/التكاليف وإدراجها في الرد.</li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Footer */}
        <footer className="mt-6 flex items-center justify-between rounded-2xl border border-white/40 bg-white/60 p-3 text-xs text-muted-foreground backdrop-blur">
          <span>© Sima AI — Deep Processing + Deep Chat (Demo)</span>
          <span>RAG • Ingest • Chunk • Embed • Stream</span>
        </footer>
      </div>
    </main>
  )
}

// ————————————————————————————————————————
// helpers
// ————————————————————————————————————————
function sleep(ms: number) { return new Promise((r) => setTimeout(r, ms)) }

function composeAnswer(q: string, sys: string, ctx: Chunk[]): string {
  const src = ctx.map((c, i) => `[S${i + 1} ${c.docId}] ${c.text}`).join("\n")
  const tips = ctx.length ? `\n\nالمراجع:\n${ctx.map((c,i)=>`[S${i+1}] من ${c.docId}/${c.id.split('#')[1]}`).join(" • ")}` : ""
  return `${sys}\n\nسؤالك: ${q}\n\nإجابة مختصرة مدعومة بالسياق المتاح.\n${src?`\nملخص: يعتمد الحل على ${ctx[0].text.slice(0, 48)}…`:""}${tips}`
}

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
import { Switch } from "@/components/ui/switch"
import { Separator } from "@/components/ui/separator"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/components/ui/tabs"
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Brain,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  FileCheck2,
  FileSearch,
  Settings,
  Hammer,
  Wrench,
  ListChecks,
  Scale,
  Upload,
  Send,
  Bot,
  Activity,
  Info,
} from "lucide-react"
import {
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  BarChart,
  Bar,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
} from "recharts"

// ————————————————————————————————————————
// Demo domain: AI‑assisted Review, Compliance & Match (Architecture)
// References to: EU AI Act (risk‑based), ISO/IEC 42001 (AIMS controls), NIST AI RMF (governance functions)
// ————————————————————————————————————————

type Severity = "low" | "med" | "high"

interface RuleCheck {
  id: string
  title: string
  category: string
  passed: boolean
  severity: Severity
  evidence?: string // asset id or link
  note?: string
}

interface Finding {
  id: string
  title: string
  severity: Severity
  ref: string // standard / guideline reference
  details: string
  fix: string
}

const RULES: RuleCheck[] = [
  { id: "R-01", title: "مطابقة نسب الفتحات (جنوب)", category: "الفتحات", passed: false, severity: "med", evidence: "A-1006", note: "النسبة أعلى من الموصى به" },
  { id: "R-02", title: "وجود عناصر ظل فعّالة (غرب)", category: "الظل", passed: false, severity: "high", evidence: "A-1003" },
  { id: "R-03", title: "اتساق زخرفة الكورنيش", category: "الزخارف", passed: true, severity: "low" },
  { id: "R-04", title: "مواد محلية/ملائمة للمناخ", category: "المواد", passed: true, severity: "low" },
  { id: "R-05", title: "تكوين واجهة متوازن", category: "الواجهات", passed: true, severity: "med" },
]

const AI_FINDINGS: Finding[] = [
  { id: "F-201", title: "زيادة الفتحات على الواجهة الجنوبية", severity: "med", ref: "Najdi/Central — Openings Ratio", details: "الكسب الحراري مرتفع، والإبهار محتمل في منتصف النهار.", fix: "تقليل فتحات الجنوب 8–12% أو استخدام مشربيات/رواشين ذات عمق ≥ 1.0م." },
  { id: "F-202", title: "قصور الظل على الأروقة الغربية", severity: "high", ref: "Najdi/Central — Shading Devices", details: "ظلال غير كافية ما بين 14:00–17:00.", fix: "تعميق البروزات أو إضافة مظلات صلبة/مشربيات بعمق مناسب." },
]

// Risk classification (EU AI Act inspired — simplified demo)
// input → determines risk band for the *AI review process* (not the building)
function classifyRisk({ usesPersonalData, impactsPermits, automatedDecision }: { usesPersonalData: boolean; impactsPermits: boolean; automatedDecision: boolean }) {
  if (automatedDecision && impactsPermits) return { band: "High", color: "#CE7884" }
  if (usesPersonalData || automatedDecision) return { band: "Limited", color: "#B69252" }
  return { band: "Minimal", color: "#226556" }
}

// Compliance score from RULES
function complianceScore(rules: RuleCheck[]) {
  const total = rules.length
  const passed = rules.filter(r => r.passed).length
  return Math.round((passed / Math.max(1, total)) * 100)
}

const palette = ["#226556", "#CE7884", "#B69252", "#2F7A73", "#9FB28E", "#F3EBDA"]

// KPI series (mock)
const kpi = [
  { m: "يناير", c: 78, a: 3 },
  { m: "فبراير", c: 80, a: 2 },
  { m: "مارس", c: 83, a: 4 },
  { m: "أبريل", c: 85, a: 5 },
  { m: "مايو", c: 87, a: 3 },
  { m: "يونيو", c: 89, a: 2 },
]

// ————————————————————————————————————————
// DEV tests — visible
// ————————————————————————————————————————
interface TestCase { name: string; run: () => boolean }
const DEV_TESTS: TestCase[] = [
  { name: "Score computes correctly", run: () => complianceScore([{passed:true} as any,{passed:false} as any,{passed:true} as any]) === 67 },
  { name: "Risk classification bands", run: () => classifyRisk({usesPersonalData:false, impactsPermits:true, automatedDecision:true}).band === "High" },
  { name: "Findings non‑empty", run: () => AI_FINDINGS.length > 0 },
]

export default function AIComplianceReviewDashboard(){
  const [rules, setRules] = useState<RuleCheck[]>(RULES)
  const [findings, setFindings] = useState<Finding[]>(AI_FINDINGS)
  const [autoDecisions, setAutoDecisions] = useState(false)
  const [usePII, setUsePII] = useState(false)
  const [impactsPermits, setImpactsPermits] = useState(true)
  const [threshold, setThreshold] = useState(85)
  const [running, setRunning] = useState(false)
  const [pct, setPct] = useState(0)
  const [preview, setPreview] = useState<RuleCheck|null>(null)

  const score = useMemo(()=> complianceScore(rules), [rules])
  const risk = useMemo(()=> classifyRisk({ usesPersonalData: usePII, impactsPermits, automatedDecision: autoDecisions }), [usePII, impactsPermits, autoDecisions])

  useEffect(()=>{ if (running) { let p=0; const id=setInterval(()=>{ p=Math.min(100, p+7); setPct(p); if(p===100){ clearInterval(id); setRunning(false) } }, 180); return ()=>clearInterval(id) } }, [running])

  return (
    <main dir="rtl" className="min-h-dvh bg-[radial-gradient(70%_60%_at_100%_0%,rgba(34,101,86,0.08),transparent),radial-gradient(60%_50%_at_0%_100%,rgba(206,120,132,0.08),transparent)]">
      <div className="mx-auto max-w-[1400px] px-4 py-4 lg:py-6">
        {/* Header */}
        <header className="rounded-2xl border border-white/40 bg-white/60 p-3 backdrop-blur">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2">
              <div className="size-9 rounded-xl bg-emerald-600/90 text-white grid place-content-center shadow-sm">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm text-emerald-900/80">Sima AI</p>
                <h1 className="font-semibold leading-tight">لوحة المراجعة والامتثال والتطابق — بالذكاء الاصطناعي</h1>
              </div>
            </div>
            <div className="ms-auto flex items-center gap-2">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary" className="gap-2 rounded-xl bg-white/80"><Settings className="h-4 w-4"/>إعدادات المراجعة</Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-80">
                  <DropdownMenuLabel>تصنيف مخاطر النظام (EU AI Act)</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <div className="space-y-2 p-2 text-sm">
                    <label className="flex items-center justify-between rounded-xl border bg-white/70 p-2"><span>قرارات آلية تؤثر على الرخص/التصاريح</span><Switch checked={impactsPermits} onCheckedChange={v=>setImpactsPermits(!!v)} /></label>
                    <label className="flex items-center justify-between rounded-xl border bg-white/70 p-2"><span>يستخدم بيانات شخصية (PII)</span><Switch checked={usePII} onCheckedChange={v=>setUsePII(!!v)} /></label>
                    <label className="flex items-center justify-between rounded-xl border bg-white/70 p-2"><span>قرار نهائي آلي بالكامل</span><Switch checked={autoDecisions} onCheckedChange={v=>setAutoDecisions(!!v)} /></label>
                    <div className="rounded-xl border bg-white/70 p-2">المستوى الحالي: <b style={{color:risk.color}}>{risk.band}</b></div>
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel>حدّ القبول</DropdownMenuLabel>
                  <div className="p-2">
                    <input type="range" min={60} max={95} value={threshold} onChange={(e)=>setThreshold(parseInt(e.target.value,10))} className="w-full" />
                    <div className="mt-1 text-xs text-muted-foreground">الحالي: {threshold}%</div>
                  </div>
                </DropdownMenuContent>
              </DropdownMenu>
              <Button className="gap-2 rounded-xl" onClick={()=> setRunning(true)}><Brain className="h-4 w-4"/>تشغيل المراجعة بالذكاء الاصطناعي</Button>
              {running ? <Badge variant="secondary" className="rounded-xl">جارٍ… {pct}%</Badge> : <Badge variant="outline" className="rounded-xl">جاهز</Badge>}
            </div>
          </div>
        </header>

        {/* Body */}
        <section className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left rail — KPIs & Risk */}
          <aside className="lg:col-span-3 space-y-3">
            <Card className="rounded-2xl border-white/40 bg-white/60 backdrop-blur">
              <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><FileCheck2 className="h-4 w-4"/>مؤشرات المطابقة</CardTitle><CardDescription>ستة أشهر</CardDescription></CardHeader>
              <CardContent className="h-40">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={kpi}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="m" />
                    <YAxis domain={[60,100]} />
                    <Tooltip />
                    <Line dataKey="c" name="الامتثال %" stroke={palette[0]} strokeWidth={2}/>
                    <Line dataKey="a" name="المخالفات" stroke={palette[1]} strokeWidth={2}/>
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="rounded-2xl border-white/40 bg-white/60 backdrop-blur">
              <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><Scale className="h-4 w-4"/>تصنيف المخاطر</CardTitle><CardDescription>EU AI Act — مبسط</CardDescription></CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex items-center justify-between rounded-xl border bg-white/70 p-2"><span>المستوى</span><Badge className="rounded-xl" style={{backgroundColor:risk.color}}>{risk.band}</Badge></div>
                <p className="text-xs text-muted-foreground">هذا التصنيف يخص <u>نظام المراجعة الآلي</u> نفسه. القرارات النهائية يجب أن تتضمّن <b>رقابة بشرية</b> وإفصاحًا.</p>
              </CardContent>
            </Card>

            <Card className="rounded-2xl border-white/40 bg-white/60 backdrop-blur">
              <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><Hammer className="h-4 w-4"/>اختبارات Dev</CardTitle><CardDescription>دقة الحسابات والمنطق</CardDescription></CardHeader>
              <CardContent className="space-y-2">
                {DEV_TESTS.map((t,i)=>{ let ok=false; try{ ok=!!t.run() }catch{}; return (
                  <div key={i} className={`flex items-center justify-between rounded-xl border p-2 ${ok?"border-emerald-200 bg-emerald-50":"border-red-200 bg-red-50"}`}>
                    <span className="text-sm">{t.name}</span>
                    {ok? <CheckCircle2 className="h-4 w-4 text-emerald-600"/> : <AlertTriangle className="h-4 w-4 text-red-600"/>}
                  </div>
                )})}
              </CardContent>
            </Card>
          </aside>

          {/* Main */}
          <div className="lg:col-span-9 space-y-4">
            {/* Score & gating */}
            <Card className="rounded-2xl border-white/40 bg-white/60 backdrop-blur">
              <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><ListChecks className="h-4 w-4"/>النتيجة العامة</CardTitle><CardDescription>Gate لإصدار الشهادة</CardDescription></CardHeader>
              <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <div className="rounded-xl border bg-white/70 p-3 text-sm flex items-center justify-between"><span>درجة الامتثال</span><Badge className="rounded-xl">{score}%</Badge></div>
                <div className="rounded-xl border bg-white/70 p-3 text-sm flex items-center justify-between"><span>حد القبول</span><Badge variant="secondary" className="rounded-xl">{threshold}%</Badge></div>
                <div className="rounded-xl border bg-white/70 p-3 text-sm flex items-center justify-between"><span>حالة الشهادة</span>{score>=threshold? <Badge className="rounded-xl">جاهزة</Badge> : <Badge variant="outline" className="rounded-xl">بانتظار التحسين</Badge>}</div>
              </CardContent>
              <CardFooter className="text-xs text-muted-foreground">التزامًا بمبدأ الحوكمة (NIST AI RMF / ISO 42001): لا يصدر قرار آلي نهائي دون مراجعة بشرية حيثما لزم.</CardFooter>
            </Card>

            {/* Rules table */}
            <Card className="rounded-2xl border-white/40 bg-white/60 backdrop-blur">
              <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><FileSearch className="h-4 w-4"/>فحوصات القواعد</CardTitle><CardDescription>تفاصيل الامتثال حسب الفئة</CardDescription></CardHeader>
              <CardContent className="p-0">
                <div className="max-w-full overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead><tr className="text-muted-foreground"><th className="p-2 text-start">القاعدة</th><th className="p-2 text-start">الفئة</th><th className="p-2 text-start">النتيجة</th><th className="p-2 text-start">الشدة</th><th className="p-2 text-start">الدليل</th><th className="p-2 text-start">ملاحظات</th></tr></thead>
                    <tbody>
                      {rules.map(r => (
                        <tr key={r.id} className="border-t">
                          <td className="p-2">{r.title}</td>
                          <td className="p-2">{r.category}</td>
                          <td className="p-2">{r.passed? <Badge variant="secondary" className="rounded-xl">مطابق</Badge> : <Badge variant="outline" className="rounded-xl">غير مطابق</Badge>}</td>
                          <td className="p-2">{r.severity === "high"? <Badge className="rounded-xl bg-red-600">عالية</Badge> : r.severity === "med"? <Badge className="rounded-xl">متوسطة</Badge> : <Badge variant="outline" className="rounded-xl">منخفضة</Badge>}</td>
                          <td className="p-2"><Button size="sm" variant="outline" className="rounded-xl" onClick={()=>setPreview(r)}>عرض</Button></td>
                          <td className="p-2 text-xs">{r.note || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>

            {/* AI findings & recommendations */}
            <Card className="rounded-2xl border-white/40 bg-white/60 backdrop-blur">
              <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><Bot className="h-4 w-4"/>مخرجات الذكاء الاصطناعي</CardTitle><CardDescription>انتهاكات/ملاحظات مع حلول</CardDescription></CardHeader>
              <CardContent className="space-y-2">
                {findings.map(f => (
                  <div key={f.id} className="rounded-xl border bg-white/70 p-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={f.severity==="high"?"destructive": f.severity==="med"?"secondary":"outline"} className="rounded-xl">{f.severity === "high"? "عالية": f.severity === "med"? "متوسطة": "منخفضة"}</Badge>
                      <span className="text-sm">{f.title}</span>
                      <span className="ms-auto text-xs text-muted-foreground">{f.id}</span>
                    </div>
                    <p className="mt-1 text-sm">{f.details}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2"><Badge variant="secondary" className="rounded-xl">توصية</Badge><span className="text-sm">{f.fix}</span><span className="ms-auto text-xs text-muted-foreground">مرجع: {f.ref}</span></div>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Security posture — OWASP LLM Top 10 mapping (checkboxes) */}
            <Card className="rounded-2xl border-white/40 bg-white/60 backdrop-blur">
              <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><ShieldCheck className="h-4 w-4"/>أمن تطبيق الذكاء الاصطناعي</CardTitle><CardDescription>تغطية OWASP LLM Top‑10</CardDescription></CardHeader>
              <CardContent className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {[
                  "LLM01 — Prompt Injection",
                  "LLM02 — Insecure Output Handling",
                  "LLM03 — Training Data Poisoning",
                  "LLM04 — Model DoS",
                  "LLM05 — Supply Chain",
                  "LLM06 — Sensitive Info Disclosure",
                  "LLM07 — Insecure Plugins",
                  "LLM08 — Excessive Agency",
                  "LLM09 — Overreliance",
                  "LLM10 — Model Theft",
                ].map((label,i)=> (
                  <label key={i} className="flex items-center justify-between rounded-xl border bg-white/70 p-2 text-sm">
                    <span>{label}</span>
                    <Checkbox defaultChecked={i<4} />
                  </label>
                ))}
              </CardContent>
            </Card>

            {/* Governance references */}
            <Card className="rounded-2xl border-white/40 bg-white/60 backdrop-blur">
              <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><Info className="h-4 w-4"/>المراجع والحوكمة</CardTitle><CardDescription>ISO/IEC 42001 • NIST AI RMF • EU AI Act</CardDescription></CardHeader>
              <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-3 text-sm">
                <div className="rounded-xl border bg-white/70 p-3">
                  <div className="font-medium mb-1">ISO/IEC 42001</div>
                  <p className="text-xs text-muted-foreground">نظام إدارة الذكاء الاصطناعي (AIMS) — ضوابط عبر دورة حياة النظام.</p>
                  <div className="mt-2 flex flex-wrap gap-2"><Button variant="secondary" className="rounded-xl">عرض</Button><Button variant="outline" className="rounded-xl">حفظ مرجع</Button></div>
                </div>
                <div className="rounded-xl border bg-white/70 p-3">
                  <div className="font-medium mb-1">NIST AI RMF 1.0</div>
                  <p className="text-xs text-muted-foreground">الوظائف: الحوكمة، القياس، الإدارة — لتحسين الثقة وتقليل المخاطر.</p>
                  <div className="mt-2 flex flex-wrap gap-2"><Button variant="secondary" className="rounded-xl">عرض</Button><Button variant="outline" className="rounded-xl">Playbook</Button></div>
                </div>
                <div className="rounded-xl border bg-white/70 p-3">
                  <div className="font-medium mb-1">EU AI Act</div>
                  <p className="text-xs text-muted-foreground">نهج قائم على المخاطر، متطلبات للأنظمة عالية الخطورة، شفافية ونشر معلومات.</p>
                  <div className="mt-2 flex flex-wrap gap-2"><Button variant="secondary" className="rounded-xl">Explorer</Button><Button variant="outline" className="rounded-xl">O.J. 2024</Button></div>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Preview dialog */}
        <Dialog open={!!preview} onOpenChange={(v)=> !v && setPreview(null)}>
          <DialogContent className="max-w-2xl">
            <DialogHeader><DialogTitle>الدليل — {preview?.id}</DialogTitle></DialogHeader>
            <div className="aspect-video w-full rounded-xl border bg-[linear-gradient(120deg,rgba(34,101,86,0.1),rgba(243,235,218,0.3))] grid place-content-center text-muted-foreground">
              <span className="text-sm">(Placeholder) معاينة مرفق الدليل: {preview?.evidence || "—"}</span>
            </div>
            <div className="text-sm"><b>القاعدة:</b> {preview?.title}<br/><b>الفئة:</b> {preview?.category}<br/><b>النتيجة:</b> {preview?.passed?"مطابق":"غير مطابق"}</div>
          </DialogContent>
        </Dialog>

        {/* Footer */}
        <footer className="mt-6 flex items-center justify-between rounded-2xl border border-white/40 bg-white/60 p-3 text-xs text-muted-foreground backdrop-blur">
          <span>© Sima AI — AI Compliance Review (Demo)</span>
          <span>Risk‑based • Rule Checks • AI Findings • Security • Governance</span>
        </footer>
      </div>
    </main>
  )
}

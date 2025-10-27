import React, { useEffect, useMemo, useState } from "react"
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
  Brain,
  Gauge,
  Activity,
  AlertTriangle,
  Ruler,
  Hammer,
  Sparkles,
  FileSearch,
  Scale,
  Leaf,
  Building2,
  ChevronLeft,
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
  AreaChart,
  Area,
} from "recharts"

// ————————————————————————————————————————
// Demo domain: Deep Analysis for Saudi Architecture Compliance
// Categories aligned with public guideline themes (facade, massing, courtyards, openings, ornament, materials, shade, color)
// ————————————————————————————————————————

const CATS = [
  "الواجهات", // Facades
  "الكتلة",   // Massing
  "الأفنية",   // Courtyards
  "الفتحات",   // Openings
  "الزخارف",   // Ornament
  "المواد",    // Materials
  "الظل",      // Shading
  "الألوان",   // Colors
]




const baseScores = [
  { cat: "الواجهات", score: 82 },
  { cat: "الكتلة", score: 88 },
  { cat: "الأفنية", score: 91 },
  { cat: "الفتحات", score: 73 },
  { cat: "الزخارف", score: 69 },
  { cat: "المواد", score: 86 },
  { cat: "الظل", score: 78 },
  { cat: "الألوان", score: 84 },
]

const violations = [
  { id: "V-301", cat: "الفتحات", severity: "med", ruleRef: "Najdi/Central §Openings Ratio", note: "نسبة الفتحات في الواجهة الجنوبية أعلى من الموصى به.", fix: "تقليل مساحة الشبابيك 8–12% أو إضافة مشربيات تقليدية." },
  { id: "V-302", cat: "الزخارف", severity: "low", ruleRef: "Najdi/Central §Ornament Grammar", note: "زخرفة cornice غير متسقة مع التسلسل الهرمي.", fix: "تعديل سماكة وقوس الكورنيش لتتوافق مع القاموس البصري." },
  { id: "V-303", cat: "الظل", severity: "high", ruleRef: "Najdi/Central §Shading Devices", note: "ظل غير كافٍ على الأروقة الغربية.", fix: "إضافة مظلات/رواشين بعمق ≥ 1.0م مع تدرُّج مناسب." },
]

// Scenario weights (what-if). 1 preserves base, >1 boosts that category importance
const DEFAULT_WEIGHTS = {
  "الواجهات": 1,
  "الكتلة": 1,
  "الأفنية": 1,
  "الفتحات": 1,
  "الزخارف": 1,
  "المواد": 1,
  "الظل": 1,
  "الألوان": 1,
}

function weightedOverall(scores, weights) {
  const wsum = scores.reduce((s, r) => s + (weights[r.cat] ?? 1), 0)
  const total = scores.reduce((s, r) => s + r.score * (weights[r.cat] ?? 1), 0)
  return Math.round((total / wsum) * 10) / 10
}

function simulate(scores, deltas) {
  // clamp 0..100
  return scores.map((r) => ({
    cat: r.cat,
    score: Math.max(0, Math.min(100, r.score + (deltas[r.cat] ?? 0))),
  }))
}

// palette
const palette = ["#226556", "#CE7884", "#B69252", "#2F7A73", "#9FB28E", "#F3EBDA"]

// ————————————————————————————————————————
// DEV Tests — visible panel
// ————————————————————————————————————————
const DEV_TESTS = [
  { name: "All categories present", run: () => CATS.every((c) => baseScores.some((s) => s.cat === c)) },
  { name: "Scores within 0..100", run: () => baseScores.every((s) => s.score >= 0 && s.score <= 100) },
  { name: "Weighted average works", run: () => weightedOverall(baseScores, DEFAULT_WEIGHTS) > 0 },
  { name: "Simulation clamps bounds", run: () => simulate([{ cat: "الواجهات", score: 99 }], { "الواجهات": 10 })[0].score === 100 },
]

// ————————————————————————————————————————
// Component
// ————————————————————————————————————————
export default function DeepAnalysis({ onBack }) {
  const [style, setStyle] = useState("Najdi — نجد الوسطى") // chosen design family
  const [weights, setWeights] = useState(DEFAULT_WEIGHTS)
  const [deltas, setDeltas] = useState({
    "الزخارف": +8,
    "الفتحات": +6,
    "الظل": +7,
  })
  const [threshold, setThreshold] = useState(85)
  const [showBench, setShowBench] = useState(true)

  const scenarioA = baseScores
  const scenarioB = useMemo(() => simulate(baseScores, deltas), [deltas])

  const overallA = useMemo(() => weightedOverall(scenarioA, weights), [scenarioA, weights])
  const overallB = useMemo(() => weightedOverall(scenarioB, weights), [scenarioB, weights])

  const kpiSeries = [
    { m: "يناير", a: 78, b: 80 },
    { m: "فبراير", a: 79, b: 81 },
    { m: "مارس", a: 82, b: 84 },
    { m: "أبريل", a: 83, b: 86 },
    { m: "مايو", a: 85, b: 88 },
    { m: "يونيو", a: 86, b: 89 },
  ]

  // DEV tests run
  const [testResults, setTestResults] = useState(null)
  useEffect(() => {
    setTestResults(DEV_TESTS.map((t) => { try { return !!t.run() } catch { return false } }))
  }, [])

  return (
    <main dir="rtl" className="min-h-dvh bg-[radial-gradient(70%_60%_at_100%_0%,rgba(34,101,86,0.08),transparent),radial-gradient(60%_50%_at_0%_100%,rgba(206,120,132,0.08),transparent)]">
      <div className="mx-auto max-w-[1400px] px-4 py-4 lg:py-6">
        {/* Header */}
        <header className="rounded-2xl border border-white/40 bg-white/60 p-3 backdrop-blur">
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="ghost" onClick={onBack} className="rounded-xl"><ChevronLeft className="h-4 w-4 ml-1"/>رجوع</Button>
            <div className="flex items-center gap-2">
              <div className="size-9 rounded-xl bg-emerald-600/90 text-white grid place-content-center shadow-sm">
                <Brain className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm text-emerald-900/80">Sima AI</p>
                <h1 className="font-semibold leading-tight">لوحة التحليل العميقة</h1>
              </div>
            </div>
            <div className="ms-auto flex items-center gap-2">
              <div className="hidden items-center gap-2 rounded-xl border bg-white/70 p-2 lg:flex">
                <span className="text-sm">النمط/الطراز:</span>
                <select value={style} onChange={(e)=>setStyle(e.target.value)} className="rounded-xl border bg-white/80 p-2">
                  <option>Najdi — نجد الوسطى</option>
                  <option>Hijazi — الساحل الحجازي</option>
                  <option>Sarawat — جبال السروات</option>
                  <option>Eastern — الساحل الشرقي</option>
                </select>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary" className="gap-2 rounded-xl bg-white/80"><FileSearch className="h-4 w-4"/>أدلة/مراجع</Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-72">
                  <DropdownMenuLabel>المراجع العامة</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem>خريطة الطرز — 19 طرازًا</DropdownMenuItem>
                  <DropdownMenuItem>إرشادات نجد الوسطى (AR/EN)</DropdownMenuItem>
                  <DropdownMenuItem>إرشادات السروات</DropdownMenuItem>
                  <DropdownMenuItem>إرشادات القطيف/الشرقية</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </header>

        <section className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left rail: KPIs & Threshold */}
          <aside className="lg:col-span-3 space-y-3">
            <Card className="rounded-2xl border-white/40 bg-white/60 backdrop-blur">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2"><Gauge className="h-4 w-4"/>مؤشرات سريعة</CardTitle>
                <CardDescription>نظرة عامة للحالة</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-2 text-sm">
                <div className="flex items-center justify-between rounded-xl border bg-white/70 p-2">
                  <span>المطابقة العامة (A)</span>
                  <Badge className="rounded-xl">{overallA}%</Badge>
                </div>
                <div className="flex items-center justify-between rounded-xl border bg-white/70 p-2">
                  <span>المطابقة العامة (B)</span>
                  <Badge variant="secondary" className="rounded-xl">{overallB}%</Badge>
                </div>
                <div className="flex items-center justify-between rounded-xl border bg-white/70 p-2">
                  <span>الانحراف عن العتبة</span>
                  <Badge variant={overallA>=threshold?"default":"destructive"} className="rounded-xl">{Math.round((overallA-threshold)*10)/10}</Badge>
                </div>
                <div className="space-y-1 rounded-xl border bg-white/70 p-2">
                  <Label className="text-xs">حدّ القبول (Threshold)</Label>
                  <input type="range" min={60} max={95} value={threshold} onChange={(e)=>setThreshold(parseInt(e.target.value, 10))} className="w-full" />
                  <div className="text-xs text-muted-foreground">الحالي: {threshold}%</div>
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-2xl border-white/40 bg-white/60 backdrop-blur">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2"><Activity className="h-4 w-4"/>الاتجاه عبر الزمن</CardTitle>
                <CardDescription>6 أشهر</CardDescription>
              </CardHeader>
              <CardContent className="h-40">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={kpiSeries}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="m" />
                    <YAxis domain={[60, 100]} />
                    <Tooltip />
                    <Line type="monotone" dataKey="a" name="A" stroke={palette[0]} strokeWidth={2} />
                    <Line type="monotone" dataKey="b" name="B" stroke={palette[1]} strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="rounded-2xl border-white/40 bg-white/60 backdrop-blur">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2"><Scale className="h-4 w-4"/>الأوزان</CardTitle>
                <CardDescription>أهمية الفئات</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {CATS.map((c)=> (
                  <div key={c} className="flex items-center justify-between rounded-xl border bg-white/70 p-2">
                    <span className="text-sm">{c}</span>
                    <div className="flex items-center gap-2">
                      <input type="range" min={0.5} max={2} step={0.1} value={weights[c]} onChange={(e)=>setWeights((w)=> ({...w, [c]: parseFloat(e.target.value)}))} />
                      <Badge variant="outline" className="rounded-xl">{weights[c].toFixed(1)}×</Badge>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </aside>

          {/* Main analytics */}
          <div className="lg:col-span-9 space-y-4">
            {/* Scenario compare */}
            <Card className="rounded-2xl border-white/40 bg-white/60 backdrop-blur">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2"><Sparkles className="h-4 w-4"/>مقارنة سيناريوهات</CardTitle>
                <CardDescription>تحسين موجه بالقواعد {style}</CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart data={CATS.map((c, i)=> ({cat:c, A: scenarioA[i].score, B: scenarioB[i].score}))}>
                      <PolarGrid />
                      <PolarAngleAxis dataKey="cat" />
                      <PolarRadiusAxis domain={[0,100]} />
                      <Radar dataKey="A" stroke={palette[0]} fill={palette[0]} fillOpacity={0.25} />
                      <Radar dataKey="B" stroke={palette[1]} fill={palette[1]} fillOpacity={0.2} />
                      <Tooltip />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-3">
                  <div className="rounded-xl border bg-white/70 p-2 text-sm">
                    <div className="flex items-center justify-between"><span>المطابقة العامة — A</span><Badge className="rounded-xl">{overallA}%</Badge></div>
                    <div className="flex items-center justify-between"><span>المطابقة العامة — B</span><Badge variant="secondary" className="rounded-xl">{overallB}%</Badge></div>
                  </div>
                  <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                    {CATS.map((c, i)=> (
                      <div key={c} className="rounded-xl border bg-white/70 p-2 text-sm">
                        <div className="flex items-center justify-between">
                          <span>{c}</span>
                          <Badge variant={(scenarioB[i].score - scenarioA[i].score)>=0?"secondary":"outline"} className="rounded-xl">{(scenarioB[i].score - scenarioA[i].score)>=0?"+":""}{(scenarioB[i].score - scenarioA[i].score).toFixed(0)}</Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="rounded-xl border bg-white/70 p-2">
                    <Label className="text-xs">معاملات التحسين (B)</Label>
                    <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                      <div className="space-y-1">
                        <Label className="text-xs">الزخارف</Label>
                        <input type="range" min={-10} max={+10} value={deltas["الزخارف"] ?? 0} onChange={(e)=> setDeltas((d)=> ({...d, "الزخارف": parseInt(e.target.value,10)}))} />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">الفتحات</Label>
                        <input type="range" min={-10} max={+10} value={deltas["الفتحات"] ?? 0} onChange={(e)=> setDeltas((d)=> ({...d, "الفتحات": parseInt(e.target.value,10)}))} />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">الظل</Label>
                        <input type="range" min={-10} max={+10} value={deltas["الظل"] ?? 0} onChange={(e)=> setDeltas((d)=> ({...d, "الظل": parseInt(e.target.value,10)}))} />
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
              <CardFooter className="text-xs text-muted-foreground">Scenario B يمثل حلولًا مثل تعميق الرواشين/المشربيات، تحسين نسب الفتحات، وزيادة عناصر الظل في الواجهات الغربية.</CardFooter>
            </Card>

            {/* Violations & recommendations */}
            <Card className="rounded-2xl border-white/40 bg-white/60 backdrop-blur">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2"><AlertTriangle className="h-4 w-4"/>المخالفات والتوصيات</CardTitle>
                <CardDescription>مرتبة حسب الشدة</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {violations.map((v)=> (
                  <div key={v.id} className="rounded-xl border bg-white/70 p-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={v.severity==="high"?"destructive": v.severity==="med"?"secondary":"outline"} className="rounded-xl">
                        {v.severity === "high"? "عالية": v.severity === "med"? "متوسطة": "منخفضة"}
                      </Badge>
                      <span className="text-sm">{v.cat} • {v.ruleRef}</span>
                      <span className="ms-auto text-xs text-muted-foreground">{v.id}</span>
                    </div>
                    <p className="mt-1 text-sm">{v.note}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <Badge variant="secondary" className="rounded-xl">توصية</Badge>
                      <span className="text-sm">{v.fix}</span>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Evidence mapping */}
            <Card className="rounded-2xl border-white/40 bg-white/60 backdrop-blur">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2"><Building2 className="h-4 w-4"/>الأدلة والمرجع</CardTitle>
                <CardDescription>ربط النتائج بإرشادات الطراز</CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <div className="rounded-xl border bg-white/70 p-3 text-sm">
                  <div className="mb-1 font-medium">خريطة الطرز — 19 طرازًا</div>
                  <p className="text-xs text-muted-foreground">أنماط تقليدي/انتقالي/معاصر، إطار عام للواجهات والمواد والألوان.</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button variant="secondary" className="rounded-xl">فتح</Button>
                    <Button variant="outline" className="rounded-xl">حفظ كمرجع</Button>
                  </div>
                </div>
                <div className="rounded-xl border bg-white/70 p-3 text-sm">
                  <div className="mb-1 font-medium">إرشادات نجد الوسطى</div>
                  <p className="text-xs text-muted-foreground">نِسَب الفتحات، تكوين الواجهة، مفردات الزخرفة، المعالجات الظلية.</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button variant="secondary" className="rounded-xl">فتح (AR)</Button>
                    <Button variant="outline" className="rounded-xl">فتح (EN)</Button>
                  </div>
                </div>
                <div className="rounded-xl border bg-white/70 p-3 text-sm">
                  <div className="mb-1 font-medium">إرشادات السروات / القطيف</div>
                  <p className="text-xs text-muted-foreground">عناصر محلية: أفنية داخلية، مواد محلية، أقواس/زخارف.</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button variant="secondary" className="rounded-xl">السروات</Button>
                    <Button variant="outline" className="rounded-xl">القطيف</Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Dev tests */}
            <Card className="rounded-2xl border-white/40 bg-white/60 backdrop-blur">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2"><Hammer className="h-4 w-4"/>لوحة اختبارات Dev</CardTitle>
                <CardDescription>تحقق من صحة البيانات والمنطق</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {testResults?.map((ok, i)=> (
                  <div key={i} className={`flex items-center justify-between rounded-xl border p-2 ${ok?"border-emerald-200 bg-emerald-50":"border-red-200 bg-red-50"}`}>
                    <span className="text-sm">{DEV_TESTS[i].name}</span>
                    {ok ? <span className="text-emerald-700">✔</span> : <span className="text-red-600">✖</span>}
                  </div>
                ))}
                {!testResults && <p className="text-sm text-muted-foreground">تشغيل الاختبارات…</p>}
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Footer */}
        <footer className="mt-6 flex items-center justify-between rounded-2xl border border-white/40 bg-white/60 p-3 text-xs text-muted-foreground backdrop-blur">
          <span>© Sima AI — Deep Analysis (Demo)</span>
          <span>Scenario Compare • Radar • Violations • Evidence</span>
        </footer>
      </div>
    </main>
  )
}

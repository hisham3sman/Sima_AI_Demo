import React, { useState } from "react"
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
import { Progress } from "@/components/ui/progress"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar"
import { Separator } from "@/components/ui/separator"
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/components/ui/tabs"
import {
  LayoutDashboard,
  FolderOpen,
  FileText,
  Users,
  ShieldCheck,
  BarChart3,
  Bell,
  Search,
  Plus,
  Settings,
  Globe,
  CheckCircle2,
  AlertTriangle,
  Building2,
  CloudSun,
} from "lucide-react"
import {
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from "recharts"

// ————————————————————————————————————————
// بيانات وهمية (Demo Data) — جاهزة للعرض في الرسوم والبطاقات
// ————————————————————————————————————————
const kpiSeries = [
  { name: "يناير", score: 74 },
  { name: "فبراير", score: 77 },
  { name: "مارس", score: 81 },
  { name: "أبريل", score: 83 },
  { name: "مايو", score: 86 },
  { name: "يونيو", score: 88 },
]

const categoryCompliance = [
  { name: "الواجهات", value: 92 },
  { name: "الكتلة", value: 88 },
  { name: "الأفنية", value: 84 },
  { name: "الفتحات", value: 79 },
  { name: "الزخارف", value: 71 },
]

const reviewQueue = [
  {
    id: "PRJ-4207",
    title: "مركز ثقافي — الباحة",
    owner: "شركة عمران الخليج",
    status: "بانتظار المراجعة",
    score: 0,
  },
  {
    id: "PRJ-4199",
    title: "مجمع سكني — الخبر",
    owner: "SmartBuild",
    status: "مراجعة أولية",
    score: 63,
  },
  {
    id: "PRJ-4181",
    title: "متحف المدينة — جدة التاريخية",
    owner: "Atélier Hijazi",
    status: "مراجعة نهائية",
    score: 89,
  },
]

const activities = [
  { t: "قبل 10 دقائق", a: "اعتماد نموذج الطراز النجدي لمشروع PRJ-4181", icon: <CheckCircle2 className="h-4 w-4" /> },
  { t: "قبل 35 دقيقة", a: "تعليق جديد من (لجنة الجهات) على بند المناسيب", icon: <AlertTriangle className="h-4 w-4" /> },
  { t: "اليوم 09:20", a: "رفع مخطط معماري DXF – مشروع مركز ثقافي الباحة", icon: <FolderOpen className="h-4 w-4" /> },
]

const palette = ["#226556", "#CE7884", "#B69252", "#2F7A73", "#9FB28E", "#F3EBDA"] // من هوية Malika/Glass-Light مع تعديلات هادئة

// ————————————————————————————————————————
// اختبارات/فحوصات خفيفة للتأكد من صحة البيانات (DEV only)
// ————————————————————————————————————————
if (typeof process !== "undefined" && process.env.NODE_ENV !== "production") {
  // تحقّق أن السلاسل تحتوي أرقامًا صحيحة وأن القيم ضمن النطاق المتوقع
  console.assert(kpiSeries.every((d) => typeof d.score === "number"), "[TEST] kpiSeries يجب أن يحتوي أرقامًا");
  console.assert(categoryCompliance.length >= 3, "[TEST] categoryCompliance ينبغي أن لا يكون فارغًا");
  console.assert(reviewQueue.length === 3, "[TEST] reviewQueue يجب أن يحتوي 3 عناصر للعرض السريع");
}

// ————————————————————————————————————————
// الصفحة: لوحة التحكم الكاملة (أسلوب Glass-Light، RTL)
// ————————————————————————————————————————
export default function Dashboard({ onGoHome, onGoProjects, onGoLibrary, onGoTeams, onGoReports, onGoCertificates, onGoCreateProject, onGoSettings, onGoSecurity, onLogout, onGoMultilingual }) {
  const [searchQuery, setSearchQuery] = useState("")
  const [qaSettings, setQaSettings] = useState({
    minCompliance: 88,
    tolerance: 5,
    decorationLimit: 70
  })
  const [lang, setLang] = useState('ar')

  const handleSearch = (e) => {
    setSearchQuery(e.target.value)
    // Placeholder: in real app, filter data
    console.log("Searching for:", e.target.value)
  }

  const handleSaveQA = () => {
    // Placeholder: save to backend
    alert("تم حفظ إعدادات QA")
  }

  const handleResetQA = () => {
    setQaSettings({
      minCompliance: 88,
      tolerance: 5,
      decorationLimit: 70
    })
    alert("تم استعادة الإعدادات الافتراضية")
  }

  return (
    <main dir="rtl" className="min-h-dvh bg-[radial-gradient(70%_60%_at_100%_0%,rgba(34,101,86,0.08),transparent),radial-gradient(60%_50%_at_0%_100%,rgba(206,120,132,0.08),transparent)]">
      <div className="mx-auto max-w-[1400px] px-4 py-4 lg:py-6">
        {/* رأس الصفحة (Topbar) */}
        <header className="sticky top-4 z-20 rounded-2xl border border-white/40 bg-white/60 p-3 backdrop-blur supports-[backdrop-filter]:bg-white/60 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <div className="size-9 rounded-xl bg-emerald-600/90 text-white grid place-content-center shadow-sm">
                <LayoutDashboard className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm text-emerald-900/80">Sima AI</p>
                <h1 className="font-semibold leading-tight">لوحة التحكم</h1>
              </div>
            </div>
            <Separator orientation="vertical" className="mx-2 hidden h-8 lg:block" />
            <div className="ms-auto flex flex-1 items-center gap-2">
              <div className="relative hidden w-full max-w-xl items-center lg:flex">
                <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input value={searchQuery} onChange={handleSearch} placeholder="ابحث عن مشروع، شهادة، أو فريق…" className="ps-9 pe-3 bg-white/70 backdrop-blur" />
              </div>
              <Button variant="ghost" size="icon" className="rounded-xl">
                <Bell className="h-5 w-5" />
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary" className="gap-2 rounded-xl bg-white/80">
                    <Globe className="h-4 w-4" /> {lang === 'ar' ? 'العربية' : 'English'}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-44">
                  <DropdownMenuLabel>اللغة</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => setLang('ar')}>العربية</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => { setLang('en'); if (onGoMultilingual) onGoMultilingual() }}>English</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="gap-2 rounded-xl">
                    <Avatar className="size-7">
                      <AvatarImage src="" alt="AZ" />
                      <AvatarFallback>AZ</AvatarFallback>
                    </Avatar>
                    عبدالعزيز
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56">
                  <DropdownMenuLabel>حسابي</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={onGoSettings} className="gap-2"><Settings className="h-4 w-4"/>الإعدادات</DropdownMenuItem>
                  <DropdownMenuItem onClick={onGoSecurity} className="gap-2"><ShieldCheck className="h-4 w-4"/>الأمان</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={onLogout}>تسجيل الخروج</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </header>

        {/* الشبكة الرئيسية */}
        <section className="mt-4 grid grid-cols-1 gap-4 lg:mt-6 lg:grid-cols-12">
          {/* شريط جانبي */}
          <aside className="lg:col-span-3 xl:col-span-2 space-y-3">
            <Card className="rounded-2xl border-white/40 bg-white/60 backdrop-blur supports-[backdrop-filter]:bg-white/60">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <LayoutDashboard className="h-4 w-4" /> التنقل
                </CardTitle>
                <CardDescription>الوصول السريع لكل الوحدات</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-2 text-sm">
                {[
                  { icon: <LayoutDashboard className="h-4 w-4"/>, label: "لوحة التحكم", onClick: () => {} },
                  { icon: <FolderOpen className="h-4 w-4"/>, label: "المشاريع", onClick: onGoProjects },
                  { icon: <FileText className="h-4 w-4"/>, label: "المكتبة", onClick: onGoLibrary },
                  { icon: <Users className="h-4 w-4"/>, label: "الفرق", onClick: onGoTeams },
                  { icon: <BarChart3 className="h-4 w-4"/>, label: "التقارير", onClick: onGoReports },
                  { icon: <ShieldCheck className="h-4 w-4"/>, label: "الشهادات", onClick: onGoCertificates },
                ].map((item, idx) => (
                  <Button key={idx} variant={idx===0?"secondary":"ghost"} className="justify-start gap-2 rounded-xl" onClick={item.onClick}>
                    {item.icon} {item.label}
                  </Button>
                ))}
              </CardContent>
              <CardFooter className="pt-0">
                <Button onClick={onGoCreateProject} className="w-full gap-2 rounded-xl"><Plus className="h-4 w-4"/> مشروع جديد</Button>
              </CardFooter>
            </Card>

            <Card className="rounded-2xl border-white/40 bg-white/60 backdrop-blur supports-[backdrop-filter]:bg-white/60">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">إعدادات الطراز السعودي</CardTitle>
                <CardDescription>فعّل/عطّل قواعد الطرز حسب المنطقة</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {[
                  {label: "الطراز النجدي (الوسطى)", def: true},
                  {label: "الطراز الحجازي (الغربية)", def: true},
                  {label: "سروات (الجنوبية)", def: false},
                  {label: "الساحل الشرقي", def: false},
                ].map((opt, i)=> (
                  <div key={i} className="flex items-center justify-between rounded-xl border bg-white/60 px-3 py-2">
                    <div className="space-y-1">
                      <p className="text-sm font-medium leading-none">{opt.label}</p>
                      <p className="text-xs text-muted-foreground">تأثير على التقييم والتوصيات</p>
                    </div>
                    <Switch defaultChecked={opt.def} />
                  </div>
                ))}
              </CardContent>
            </Card>
          </aside>

          {/* المحتوى الرئيسي */}
          <div className="lg:col-span-9 xl:col-span-10 space-y-4">
            {/* أشرطة سريعة */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <Card className="rounded-2xl border-white/40 bg-white/60 backdrop-blur supports-[backdrop-filter]:bg-white/60">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">نسبة المطابقة العامة</CardTitle>
                  <CardDescription>جميع المشاريع خلال آخر 6 أشهر</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex items-end justify-between">
                    <div className="space-y-2">
                      <div className="text-4xl font-bold">88%</div>
                      <Badge variant="secondary" className="rounded-xl">+3% هذا الشهر</Badge>
                    </div>
                    <div className="h-20 w-40">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={kpiSeries} margin={{ left: 0, right: 0, top: 10, bottom: 0 }}>
                          <defs>
                            <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor={palette[0]} stopOpacity={0.35}/>
                              <stop offset="95%" stopColor={palette[0]} stopOpacity={0}/>
                            </linearGradient>
                          </defs>
                          <Area type="monotone" dataKey="score" stroke={palette[0]} fillOpacity={1} fill="url(#g1)" />
                          <Tooltip />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="rounded-2xl border-white/40 bg-white/60 backdrop-blur supports-[backdrop-filter]:bg-white/60">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">قائمة المراجعة</CardTitle>
                  <CardDescription>أحدث 3 مشاريع</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {reviewQueue.map((r)=> (
                    <div key={r.id} className="flex items-center justify-between rounded-xl border bg-white/70 p-2">
                      <div>
                        <p className="text-sm font-medium">{r.title}</p>
                        <p className="text-xs text-muted-foreground">{r.owner} • {r.id}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {r.score ? (
                          <Badge className="rounded-xl" variant={r.score>=85?"default":"secondary"}>{r.score}</Badge>
                        ) : (
                          <Badge className="rounded-xl" variant="outline">جديد</Badge>
                        )}
                        <Button size="sm" className="rounded-xl">فتح</Button>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card className="rounded-2xl border-white/40 bg-white/60 backdrop-blur supports-[backdrop-filter]:bg-white/60">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">جاهزية الشهادات</CardTitle>
                  <CardDescription>المشاريع المعتمدة خلال 30 يوم</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <Progress value={62} className="h-2" />
                    <div className="flex items-center justify-between text-sm">
                      <span>المتبقي للمراجعة</span>
                      <span className="font-semibold">38%</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* رسومات ولوحات */}
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
              <Card className="xl:col-span-2 rounded-2xl border-white/40 bg-white/60 backdrop-blur supports-[backdrop-filter]:bg-white/60">
                <CardHeader>
                  <CardTitle className="text-base">اتجاه المطابقة عبر الأشهر</CardTitle>
                  <CardDescription>خطّ زمني لنسب المطابقة العامة</CardDescription>
                </CardHeader>
                <CardContent className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={kpiSeries} margin={{ right: 16, left: -16 }}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" />
                      <YAxis domain={[60, 100]} />
                      <Tooltip />
                      <Line type="monotone" dataKey="score" stroke={palette[0]} strokeWidth={2} dot={{ r: 3 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card className="rounded-2xl border-white/40 bg-white/60 backdrop-blur supports-[backdrop-filter]:bg-white/60">
                <CardHeader>
                  <CardTitle className="text-base">مطابقة حسب الفئة</CardTitle>
                  <CardDescription>المكونات التصميمية الرئيسية</CardDescription>
                </CardHeader>
                <CardContent className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={categoryCompliance}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" />
                      <YAxis domain={[0, 100]} />
                      <Tooltip />
                      <Bar dataKey="value" radius={[6,6,0,0]}>
                        {categoryCompliance.map((_, i)=> (
                          <Cell key={i} fill={palette[i % palette.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>

            {/* مساحة العارض + الإجراءات السريعة */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <Card className="lg:col-span-2 rounded-2xl border-white/40 bg-white/60 backdrop-blur supports-[backdrop-filter]:bg-white/60">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">عارض المخطط ثلاثي الأبعاد</CardTitle>
                  <CardDescription>انعكاس فوري للملاحظات والفجوات (Demo Placeholder)</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="aspect-video w-full rounded-xl border bg-[linear-gradient(120deg,rgba(34,101,86,0.1),rgba(243,235,218,0.25))] grid place-content-center text-muted-foreground">
                    <div className="flex items-center gap-2 text-sm">
                      <Building2 className="h-4 w-4"/>
                      <span>سيتم هنا ربط العارض الحقيقي (OSD/IFC/GLB)</span>
                    </div>
                  </div>
                </CardContent>
                <CardFooter className="flex flex-wrap gap-2">
                  <Button variant="secondary" className="rounded-xl"><FolderOpen className="ms-1 h-4 w-4"/> رفع مخطط</Button>
                  <Button className="rounded-xl"><FileText className="ms-1 h-4 w-4"/> قراءة مستند</Button>
                  <Button variant="outline" className="rounded-xl"><Users className="ms-1 h-4 w-4"/> بدء جلسة مراجعة</Button>
                </CardFooter>
              </Card>

              <Card className="rounded-2xl border-white/40 bg-white/60 backdrop-blur supports-[backdrop-filter]:bg-white/60">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">الأنشطة الأخيرة</CardTitle>
                  <CardDescription>تاريخ الأحداث</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {activities.map((x, i)=> (
                    <div key={i} className="flex items-center gap-3 rounded-xl border bg-white/70 p-2">
                      <div className="text-emerald-700">{x.icon}</div>
                      <div className="min-w-0">
                        <p className="truncate text-sm">{x.a}</p>
                        <p className="text-xs text-muted-foreground">{x.t}</p>
                      </div>
                    </div>
                  ))}
                </CardContent>
                <CardFooter>
                  <Button variant="ghost" className="w-full rounded-xl">عرض الكل</Button>
                </CardFooter>
              </Card>
            </div>

            {/* تبويبات متقدمة */}
            <Card className="rounded-2xl border-white/40 bg-white/60 backdrop-blur supports-[backdrop-filter]:bg-white/60">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">لوحة الخبراء</CardTitle>
                <CardDescription>أدوات متقدمة لإدارة الجودة والتحقق</CardDescription>
              </CardHeader>
              <CardContent>
                <Tabs defaultValue="qa" className="w-full">
                  <TabsList className="grid w-full grid-cols-3 rounded-xl">
                    <TabsTrigger value="qa">ضبط معايير QA</TabsTrigger>
                    <TabsTrigger value="sensors">حساسات الأداء</TabsTrigger>
                    <TabsTrigger value="evidence">Evidence Pack</TabsTrigger>
                  </TabsList>
                  <TabsContent value="qa" className="space-y-4">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                      {[
                        {label:"حد أدنى للمطابقة", key:"minCompliance"},
                        {label:"تسامح الفتحات %", key:"tolerance"},
                        {label:"حد الزخرفة", key:"decorationLimit"},
                      ].map((it, i)=> (
                        <div key={i} className="rounded-xl border bg-white/70 p-3">
                          <Label className="mb-1 block text-sm">{it.label}</Label>
                          <Input value={qaSettings[it.key]} onChange={(e)=>setQaSettings(prev=>({...prev, [it.key]:Number(e.target.value)||0}))} className="bg-white/80" />
                        </div>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button onClick={handleSaveQA} className="rounded-xl">حفظ</Button>
                      <Button onClick={handleResetQA} variant="outline" className="rounded-xl">استعادة الافتراضي</Button>
                    </div>
                  </TabsContent>
                  <TabsContent value="sensors" className="space-y-4">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <Card className="rounded-xl">
                        <CardHeader className="pb-2">
                          <CardTitle className="text-sm">درجة الحرارة الداخلية</CardTitle>
                          <CardDescription>مبنى: PRJ-4181</CardDescription>
                        </CardHeader>
                        <CardContent className="h-40">
                          <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={[{h:"08:00",v:24},{h:"12:00",v:26},{h:"16:00",v:27},{h:"20:00",v:25}] }>
                              <CartesianGrid strokeDasharray="3 3" />
                              <XAxis dataKey="h" />
                              <YAxis />
                              <Tooltip />
                              <Line type="monotone" dataKey="v" stroke={palette[2]} strokeWidth={2}/>
                            </LineChart>
                          </ResponsiveContainer>
                        </CardContent>
                      </Card>
                      <Card className="rounded-xl">
                        <CardHeader className="pb-2">
                          <CardTitle className="text-sm">إشغال الأفنية</CardTitle>
                          <CardDescription>حركة اليوم</CardDescription>
                        </CardHeader>
                        <CardContent className="h-40">
                          <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={[{h:"08:00",v:12},{h:"12:00",v:44},{h:"16:00",v:38},{h:"20:00",v:20}] }>
                              <defs>
                                <linearGradient id="g2" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="5%" stopColor={palette[1]} stopOpacity={0.4}/>
                                  <stop offset="95%" stopColor={palette[1]} stopOpacity={0}/>
                                </linearGradient>
                              </defs>
                              <XAxis dataKey="h" />
                              <YAxis />
                              <Tooltip />
                              <Area type="monotone" dataKey="v" stroke={palette[1]} fill="url(#g2)" />
                            </AreaChart>
                          </ResponsiveContainer>
                        </CardContent>
                      </Card>
                    </div>
                  </TabsContent>
                  <TabsContent value="evidence" className="space-y-3">
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                      <Button variant="secondary" className="justify-start gap-2 rounded-xl"><FileText className="h-4 w-4"/>تقرير المطابقة (PDF)</Button>
                      <Button variant="secondary" className="justify-start gap-2 rounded-xl"><ShieldCheck className="h-4 w-4"/>شهادة الطراز + QR</Button>
                      <Button variant="secondary" className="justify-start gap-2 rounded-xl"><BarChart3 className="h-4 w-4"/>تصدير البيانات (CSV)</Button>
                    </div>
                    <p className="text-xs text-muted-foreground">يتم هنا ربط الأدلة بمراجع «العمارة السعودية» الرسمية ومصادر RCMC حسب المشروع.</p>
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* تذييل بسيط */}
        <footer className="mt-6 flex items-center justify-between rounded-2xl border border-white/40 bg-white/60 p-3 text-xs text-muted-foreground backdrop-blur supports-[backdrop-filter]:bg-white/60">
          <span className="flex items-center gap-1"><CloudSun className="h-4 w-4"/> وضع Glass‑Light • RTL</span>
          <span>© Sima AI — مطابق للموجهات السعودية (Demo)</span>
        </footer>
      </div>
    </main>
  )
}

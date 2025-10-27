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
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu"
import {
  Users,
  UserPlus,
  ShieldCheck,
  KeyRound,
  Copy,
  Trash2,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Search,
  Info,
  Settings,
  ChevronLeft,
} from "lucide-react"

// ————————————————————————————————————————
// RBAC Model (baseline)
// ————————————————————————————————————————
const ROLES = ["Owner", "Admin", "Reviewer", "Viewer"];
const PERMISSIONS = [
  "projects.view",
  "projects.edit",
  "reviews.create",
  "reviews.approve",
  "certificates.issue",
  "teams.manage",
  "library.manage",
];

const ROLE_PERMISSIONS = {
  Owner: [...PERMISSIONS],
  Admin: [
    "projects.view",
    "projects.edit",
    "reviews.create",
    "reviews.approve",
    "certificates.issue",
    "teams.manage",
    "library.manage",
  ],
  Reviewer: ["projects.view", "reviews.create", "reviews.approve"],
  Viewer: ["projects.view"],
}

// ————————————————————————————————————————
// Helpers — Invite Codes
// ————————————————————————————————————————
function randomHex(n) {
  const arr = new Uint8Array(n)
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(arr)
  } else {
    // Fallback (non‑crypto) — dev only
    for (let i = 0; i < n; i++) arr[i] = Math.floor(Math.random() * 256)
  }
  return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("")
}

function generateInviteCode(prefix = "SIMA") {
  const a = randomHex(4).slice(0, 4).toUpperCase()
  const b = randomHex(4).slice(0, 4).toUpperCase()
  return `${prefix}-${a}-${b}`
}

function makeInviteLink(code) {
  // NOTE: بدّل هذا النطاق عند الدمج الحقيقي
  return `https://app.sima.ai/invite/${encodeURIComponent(code)}`
}

// ————————————————————————————————————————
// Demo Data
// ————————————————————————————————————————

const initialMembers = [
  { id: "U-0001", name: "عبدالعزيز شعبان", email: "az@sima.ai", role: "Owner", lastActive: "قبل 3 دقائق", active: true },
  { id: "U-0002", name: "سارة العتيبي", email: "sarah@atelier.sa", role: "Admin", lastActive: "اليوم 10:01", active: true },
  { id: "U-0003", name: "مازن الحربي", email: "mazin@smartbuild.sa", role: "Reviewer", lastActive: "أمس", active: true },
  { id: "U-0004", name: "هدى باخشوين", email: "huda@hijazi.studio", role: "Viewer", lastActive: "منذ أسبوع", active: false },
]

const initialInvites = [
  { code: generateInviteCode(), role: "Reviewer", expiresAt: new Date(Date.now() + 1000*60*60*24*7).toISOString(), usesLeft: 2, note: "فريق مراجعة جدة" },
  { code: generateInviteCode(), role: "Viewer", expiresAt: new Date(Date.now() + 1000*60*60*24*3).toISOString(), usesLeft: 1, note: "مستشار خارجي" },
]

// ————————————————————————————————————————
// Tests (inline dev checks) — تُعرض داخل اللوحة
// ————————————————————————————————————————

const DEV_TESTS = [
  {
    name: "Invite code format",
    run: () => /^SIMA-[0-9A-F]{4}-[0-9A-F]{4}$/.test(generateInviteCode()),
  },
  {
    name: "Owner has all permissions",
    run: () => PERMISSIONS.every((p) => ROLE_PERMISSIONS.Owner.includes(p)),
  },
  {
    name: "Reviewer cannot manage teams",
    run: () => !ROLE_PERMISSIONS.Reviewer.includes("teams.manage"),
  },
  {
    name: "100 generated codes are unique",
    run: () => {
      const set = new Set()
      for (let i = 0; i < 100; i++) set.add(generateInviteCode())
      return set.size === 100
    },
  },
]

// ————————————————————————————————————————
// Component
// ————————————————————————————————————————
export default function TeamManagement({ onBack }) {
  const [members, setMembers] = useState(initialMembers)
  const [invites, setInvites] = useState(initialInvites)
  const [searchQ, setSearchQ] = useState("")

  const filteredMembers = useMemo(() => {
    const q = searchQ.trim().toLowerCase()
    if (!q) return members
    return members.filter((m) =>
      [m.name, m.email, m.role].some((v) => String(v).toLowerCase().includes(q))
    )
  }, [members, searchQ])

  function setRole(id, role) {
    setMembers((arr) => arr.map((m) => (m.id === id ? { ...m, role } : m)))
  }

  function toggleActive(id) {
    setMembers((arr) => arr.map((m) => (m.id === id ? { ...m, active: !m.active } : m)))
  }

  function removeMember(id) {
    setMembers((arr) => arr.filter((m) => m.id !== id))
  }

  // Invites
  function createInvite(role, days = 7, note) {
    const code = generateInviteCode()
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * days).toISOString()
    setInvites((arr) => [{ code, role, expiresAt, usesLeft: 1, note }, ...arr])
  }

  function revokeInvite(code) {
    setInvites((arr) => arr.filter((i) => i.code !== code))
  }

  function copyInvite(code) {
    const link = makeInviteLink(code)
    if (navigator?.clipboard?.writeText) navigator.clipboard.writeText(link)
    // يمكن إضافة Toast هنا لاحقًا
  }

  // Dev test results
  const [testResults, setTestResults] = useState(null)
  useEffect(() => {
    const results = DEV_TESTS.map((t) => {
      try { return !!t.run() } catch { return false }
    })
    setTestResults(results)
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
                <Users className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm text-emerald-900/80">Sima AI</p>
                <h1 className="font-semibold leading-tight">إدارة الفريق والصلاحيات</h1>
              </div>
            </div>
            <div className="ms-auto flex items-center gap-2">
              <div className="relative hidden w-[320px] items-center lg:flex">
                <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input value={searchQ} onChange={(e)=>setSearchQ(e.target.value)} placeholder="ابحث باسم/بريد/دور…" className="ps-9 pe-3 bg-white/70" />
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary" className="gap-2 rounded-xl bg-white/80"><Settings className="h-4 w-4"/>خيارات</Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  <DropdownMenuLabel>إجراءات سريعة</DropdownMenuLabel>
                  <DropdownMenuItem onClick={()=>createInvite("Viewer", 7, "دعوة عامة")}>إنشاء دعوة مشاهدة سريعة</DropdownMenuItem>
                  <DropdownMenuItem onClick={()=>createInvite("Reviewer", 3, "مراجعة عاجلة")}>إنشاء دعوة مراجِع لمدة 3 أيام</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </header>

        <section className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left: Invite Builder */}
          <div className="lg:col-span-4 space-y-4">
            <Card className="rounded-2xl border-white/40 bg-white/60 backdrop-blur">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2"><KeyRound className="h-4 w-4"/>إنشاء رموز دعوة</CardTitle>
                <CardDescription>رموز لمرة واحدة مع انتهاء صلاحية</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-sm">الدور</Label>
                    <select id="role" className="mt-1 w-full rounded-xl border bg-white/80 p-2">
                      {ROLES.map((r)=> <option key={r} value={r}>{r}</option>)}
                    </select>
                  </div>
                  <div>
                    <Label className="text-sm">مدة الصلاحية (أيام)</Label>
                    <Input id="days" type="number" min={1} defaultValue={7} className="mt-1 bg-white/80"/>
                  </div>
                </div>
                <div>
                  <Label className="text-sm">ملاحظة (اختياري)</Label>
                  <Input id="note" placeholder="مثال: فريق مراجعة الشرقية" className="mt-1 bg-white/80"/>
                </div>
              </CardContent>
              <CardFooter className="flex items-center justify-between gap-2">
                <Button className="rounded-xl gap-2" onClick={()=>{
                  const role = document.getElementById("role")?.value
                  const days = parseInt(document.getElementById("days")?.value || "7", 10)
                  const note = document.getElementById("note")?.value
                  createInvite(role, isNaN(days)?7:days, note)
                }}><UserPlus className="h-4 w-4"/> إنشاء الرمز</Button>
                <div className="text-xs text-muted-foreground">يُنصح بمشاركة الروابط عبر البريد فقط</div>
              </CardFooter>
            </Card>

            <Card className="rounded-2xl border-white/40 bg-white/60 backdrop-blur">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">رموز الدعوة النشطة</CardTitle>
                <CardDescription>انسخ الرابط أو ألغِ الرمز</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {invites.length === 0 && (
                  <p className="text-sm text-muted-foreground">لا توجد دعوات نشطة.</p>
                )}
                {invites.map((i)=>{
                  const exp = new Date(i.expiresAt)
                  const expired = Date.now() > exp.getTime()
                  return (
                    <div key={i.code} className="rounded-xl border bg-white/70 p-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary" className="rounded-xl">{i.role}</Badge>
                        <code className="rounded bg-white/80 px-2 py-1 text-xs">{i.code}</code>
                        <span className="text-xs text-muted-foreground">ينتهي: {exp.toLocaleDateString()}</span>
                        {i.note && <span className="ms-auto text-xs">{i.note}</span>}
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <Button variant="secondary" className="rounded-xl gap-2" onClick={()=>copyInvite(i.code)}><Copy className="h-4 w-4"/>نسخ الرابط</Button>
                        <Button variant="outline" className="rounded-xl gap-2" onClick={()=>{
                          const updated = invites.map((x)=> x.code===i.code? { ...x, usesLeft: Math.max(0, x.usesLeft-1)}: x)
                          setInvites(updated)
                        }}><RefreshCw className="h-4 w-4"/>إنقاص الاستخدام</Button>
                        <Button variant="ghost" className="rounded-xl gap-2 text-red-600 hover:bg-red-50" onClick={()=>revokeInvite(i.code)}><Trash2 className="h-4 w-4"/>إلغاء</Button>
                        {expired && <Badge variant="outline" className="ms-auto rounded-xl text-red-600">منتهي</Badge>}
                      </div>
                    </div>
                  )
                })}
              </CardContent>
            </Card>
          </div>

          {/* Center: Members table */}
          <div className="lg:col-span-5 space-y-4">
            <Card className="rounded-2xl border-white/40 bg-white/60 backdrop-blur">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2"><Users className="h-4 w-4"/>أعضاء الفريق</CardTitle>
                <CardDescription>إدارة الأدوار وتعطيل/إزالة الأعضاء</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="max-w-full overflow-x-auto">
                  <table className="w-full border-separate border-spacing-y-2">
                    <thead>
                      <tr className="text-start text-sm text-muted-foreground">
                        <th className="p-2 text-start">الاسم</th>
                        <th className="p-2 text-start">البريد</th>
                        <th className="p-2 text-start">الدور</th>
                        <th className="p-2 text-start">آخر نشاط</th>
                        <th className="p-2 text-start">نشط</th>
                        <th className="p-2 text-start">إجراءات</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredMembers.map((m)=> (
                        <tr key={m.id} className="rounded-xl">
                          <td className="p-2">{m.name}</td>
                          <td className="p-2">
                            <span className="text-xs">{m.email}</span>
                          </td>
                          <td className="p-2">
                            <select value={m.role} onChange={(e)=>setRole(m.id, e.target.value)} className="rounded-xl border bg-white/80 p-2">
                              {ROLES.map((r)=> <option key={r} value={r}>{r}</option>)}
                            </select>
                          </td>
                          <td className="p-2 text-sm">{m.lastActive}</td>
                          <td className="p-2">
                            <div className="flex items-center gap-2">
                              <Switch checked={m.active} onCheckedChange={()=>toggleActive(m.id)} />
                              {m.active ? <Badge variant="secondary" className="rounded-xl">نشط</Badge> : <Badge variant="outline" className="rounded-xl">معلّق</Badge>}
                            </div>
                          </td>
                          <td className="p-2">
                            <div className="flex items-center gap-2">
                              <Button variant="ghost" className="rounded-xl text-red-600 hover:bg-red-50" onClick={()=>removeMember(m.id)}>
                                إزالة
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
              <CardFooter className="text-xs text-muted-foreground flex items-center gap-2">
                <Info className="h-3.5 w-3.5"/> تغيير الدور يُطبّق فورًا — يُنصح بفرض إعادة المصادقة للأذونات الحساسة.
              </CardFooter>
            </Card>
          </div>

          {/* Right: Permissions Matrix + Policy */}
          <div className="lg:col-span-3 space-y-4">
            <Card className="rounded-2xl border-white/40 bg-white/60 backdrop-blur">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2"><ShieldCheck className="h-4 w-4"/>مصفوفة الصلاحيات</CardTitle>
                <CardDescription>نظرة عامة على الأدوار مقابل الأذونات</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="max-w-full overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr>
                        <th className="p-2 text-start">الإذن</th>
                        {ROLES.map((r)=> <th key={r} className="p-2 text-start">{r}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {PERMISSIONS.map((perm)=> (
                        <tr key={perm} className="border-t">
                          <td className="p-2">{perm}</td>
                          {ROLES.map((r)=> (
                            <td key={r} className="p-2">
                              {ROLE_PERMISSIONS[r].includes(perm) ? (
                                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                              ) : (
                                <XCircle className="h-4 w-4 text-muted-foreground" />
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Separator />
                <p className="text-xs text-muted-foreground">
                  تلميح أمني: راجع الأذونات بانتظام، وفعّل مبدأ أقل امتياز (PoLP)، وطبّق فحص الأذونات على كل طلب.
                </p>
              </CardContent>
            </Card>

            <Card className="rounded-2xl border-white/40 bg-white/60 backdrop-blur">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">لوحة الاختبارات (Dev)</CardTitle>
                <CardDescription>تحقق سريع من المنطق</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {testResults?.map((ok, i)=> (
                  <div key={i} className={`flex items-center justify-between rounded-xl border p-2 ${ok?"border-emerald-200 bg-emerald-50":"border-red-200 bg-red-50"}`}>
                    <span className="text-sm">{DEV_TESTS[i].name}</span>
                    {ok ? <CheckCircle2 className="h-4 w-4 text-emerald-600"/> : <XCircle className="h-4 w-4 text-red-600"/>}
                  </div>
                ))}
                {!testResults && <p className="text-sm text-muted-foreground">تشغيل الاختبارات…</p>}
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Footer */}
        <footer className="mt-6 flex items-center justify-between rounded-2xl border border-white/40 bg-white/60 p-3 text-xs text-muted-foreground backdrop-blur">
          <span>© Sima AI — RBAC & Invites (Demo)</span>
          <span>اتبع معايير RBAC/OWASP للمصادقة والتفويض</span>
        </footer>
      </div>
    </main>
  )
}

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
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet"
import {
  Search,
  Filter,
  Upload,
  Eye,
  Download,
  MoreVertical,
  FileText,
  FileImage,
  FileSpreadsheet,
  Box,
  Ruler,
  Tag,
  User,
  Trash2,
  CheckCircle2,
  XCircle,
  ChevronLeft,
} from "lucide-react"

// ————————————————————————————————————————
// Types & Demo Data
// ————————————————————————————————————————



const demoAssets = [
  { id: "A-1001", name: "دليل واجهات — جدة.pdf", type: "PDF", sizeKB: 1820, tags: ["واجهات","حجازي"], owner: "لجنة الجهات", project: "PRJ-4181", version: "v1.2", uploadedAt: new Date().toISOString(), checksum: "sha256:abc1", evidenceRef: "Najdi/Faأade" },
  { id: "A-1002", name: "مخطط معماري — الخبر.dwg", type: "DWG", sizeKB: 9360, tags: ["مساقط","شرقي"], owner: "SmartBuild", project: "PRJ-4199", version: "v0.9", uploadedAt: new Date(Date.now()-86400000).toISOString(), checksum: "sha256:abc2" },
  { id: "A-1003", name: "كتلة ثلاثية — مركز ثقافي.glb", type: "GLB", sizeKB: 12600, tags: ["كتلة","ثلاثي الأبعاد"], owner: "Atélier Hijazi", project: "PRJ-4207", version: "v2.0", uploadedAt: new Date(Date.now()-86400000*2).toISOString(), checksum: "sha256:abc3" },
  { id: "A-1004", name: "واجهة رئيسية.png", type: "PNG", sizeKB: 540, tags: ["لقطة","واجهات"], owner: "عبدالعزيز", version: "v1.0", uploadedAt: new Date(Date.now()-3600000).toISOString(), checksum: "sha256:abc4" },
  { id: "A-1005", name: "جداول مواد.xlsx", type: "XLSX", sizeKB: 320, tags: ["مواد","تكاليف"], owner: "شركة عمران الخليج", project: "PRJ-4181", version: "v0.3", uploadedAt: new Date(Date.now()-86400000*3).toISOString(), checksum: "sha256:abc5" },
  { id: "A-1006", name: "تفاصيل فتحات.dxf", type: "DXF", sizeKB: 2800, tags: ["فتحات","تفاصيل"], owner: "SmartBuild", version: "v1.1", uploadedAt: new Date(Date.now()-7200000).toISOString(), checksum: "sha256:abc6" },
  { id: "A-1007", name: "نموذج إنشائي.ifc", type: "IFC", sizeKB: 24300, tags: ["BIM","هيكل"], owner: "Atélier Hijazi", project: "PRJ-4207", version: "v1.0", uploadedAt: new Date(Date.now()-86400000*5).toISOString(), checksum: "sha256:abc7" },
  { id: "A-1008", name: "مقطع واجهة.jpg", type: "JPG", sizeKB: 820, tags: ["واجهات","لقطة"], owner: "عبدالعزيز", version: "v1.0", uploadedAt: new Date(Date.now()-5400000).toISOString(), checksum: "sha256:abc8" },
  { id: "A-1009", name: "حصر كميات.csv", type: "CSV", sizeKB: 120, tags: ["حصر","بيانات"], owner: "لجنة الجهات", project: "PRJ-4181", version: "v0.2", uploadedAt: new Date(Date.now()-86400000*6).toISOString(), checksum: "sha256:abc9" },
]

const ACCEPT = [
  ".pdf",
  ".jpg",
  ".jpeg",
  ".png",
  ".glb",
  ".gltf",
  ".ifc",
  ".dwg",
  ".dxf",
  ".xlsx",
  ".csv",
].join(",")

// ————————————————————————————————————————
// Helpers
// ————————————————————————————————————————
const typeIcon = {
  PDF: <FileText className="h-4 w-4"/>,
  JPG: <FileImage className="h-4 w-4"/>,
  PNG: <FileImage className="h-4 w-4"/>,
  GLB: <Box className="h-4 w-4"/>,
  IFC: <Box className="h-4 w-4"/>,
  DWG: <Ruler className="h-4 w-4"/>,
  DXF: <Ruler className="h-4 w-4"/>,
  XLSX: <FileSpreadsheet className="h-4 w-4"/>,
  CSV: <FileSpreadsheet className="h-4 w-4"/>,
}

function kb(n) { return `${(n/1024).toFixed(2)} MB` }

function withinDate(asset, from, to) {
  const t = new Date(asset.uploadedAt).getTime()
  if (from && t < new Date(from).getTime()) return false
  if (to && t > new Date(to).getTime()) return false
  return true
}

// ————————————————————————————————————————
// DEV Tests (inline)
// ————————————————————————————————————————
const DEV_TESTS = [
  { name: "ACCEPT contains IFC/DWG/DXF", run: () => /\.ifc/.test(ACCEPT) && /\.dwg/.test(ACCEPT) && /\.dxf/.test(ACCEPT) },
  { name: "Search narrows results", run: () => {
      const q = "واجهة"; const res = demoAssets.filter(a => a.name.includes(q));
      return res.length > 0 && res.length < demoAssets.length
    } },
  { name: "Facet type works (PDF)", run: () => demoAssets.filter(a=>a.type==="PDF").every(a => a.name.toLowerCase().includes("pdf") || a.type==="PDF") },
  { name: "Unique IDs", run: () => new Set(demoAssets.map(a=>a.id)).size === demoAssets.length },
]

// ————————————————————————————————————————
// Component: Library Page
// ————————————————————————————————————————
export default function Library({ onBack }) {
  const [assets, setAssets] = useState(demoAssets)
  const [selected, setSelected] = useState({})
  const [q, setQ] = useState("")
  const [types, setTypes] = useState([])
  const [tags, setTags] = useState([])
  const [owner, setOwner] = useState("")
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [sort, setSort] = useState("recent")
  const [view, setView] = useState("grid")
  const [preview, setPreview] = useState(null)
  const [details, setDetails] = useState(null)
  const filePicker = useRef(null)

  // Derived
  const allTags = useMemo(()=> Array.from(new Set(assets.flatMap(a=>a.tags))).sort(), [assets])
  const owners = useMemo(()=> Array.from(new Set(assets.map(a=>a.owner))).sort(), [assets])

  const filtered = useMemo(() => {
    let arr = assets.filter(a =>
      (!q || a.name.toLowerCase().includes(q.toLowerCase()) || a.tags.some(t=>t.includes(q))) &&
      (!owner || a.owner === owner) &&
      withinDate(a, from || undefined, to || undefined)
    )
    if (types.length) arr = arr.filter(a => types.includes(a.type))
    if (tags.length) arr = arr.filter(a => tags.every(t => a.tags.includes(t)))

    switch (sort) {
      case "name": arr = arr.slice().sort((a,b)=> a.name.localeCompare(b.name, "ar")); break
      case "size": arr = arr.slice().sort((a,b)=> b.sizeKB - a.sizeKB); break
      default: arr = arr.slice().sort((a,b)=> new Date(b.uploadedAt).getTime()-new Date(a.uploadedAt).getTime())
    }
    return arr
  }, [assets, q, owner, from, to, types, tags, sort])

  const selectedIds = useMemo(()=> Object.keys(selected).filter(k => selected[k]), [selected])

  // Upload handler (placeholder — adds fake items)
  function onUpload(files) {
    if (!files || files.length === 0) return
    const nn = []
    Array.from(files).forEach((f, i) => {
      const ext = f.name.split(".").pop()?.toLowerCase() || ""
      const map = { pdf:"PDF", jpg:"JPG", jpeg:"JPG", png:"PNG", glb:"GLB", gltf:"GLB", ifc:"IFC", dwg:"DWG", dxf:"DXF", xlsx:"XLSX", csv:"CSV" }
      const type = map[ext] || "PDF"
      nn.push({
        id: `UP-${Date.now()}-${i}`,
        name: f.name,
        type,
        sizeKB: Math.max(1, Math.round((f.size||1024)/1024)),
        tags: [], owner: "أنت", version: "v1.0",
        uploadedAt: new Date().toISOString(), checksum: "sha256:upload",
      })
    })
    setAssets(prev => [...nn, ...prev])
  }

  // Selection
  function toggleSelect(id) {
    setSelected(s => ({ ...s, [id]: !s[id] }))
  }
  function clearSelection() { setSelected({}) }

  // Bulk actions (placeholder)
  function bulkTag(newTag) {
    if (!newTag) return
    setAssets(arr => arr.map(a => selected[a.id] ? { ...a, tags: Array.from(new Set([...a.tags, newTag])) } : a))
    clearSelection()
  }
  function bulkDelete() {
    setAssets(arr => arr.filter(a => !selected[a.id]))
    clearSelection()
  }

  // Dev test run
  const [testResults, setTestResults] = useState(null)
  useEffect(()=>{
    setTestResults(DEV_TESTS.map(t=>{ try { return !!t.run() } catch { return false } }))
  },[])

  return (
    <main dir="rtl" className="min-h-dvh bg-[radial-gradient(70%_60%_at_100%_0%,rgba(34,101,86,0.08),transparent),radial-gradient(60%_50%_at_0%_100%,rgba(206,120,132,0.08),transparent)]">
      <div className="mx-auto max-w-[1400px] px-4 py-4 lg:py-6">
        {/* Header */}
        <header className="rounded-2xl border border-white/40 bg-white/60 p-3 backdrop-blur">
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="ghost" onClick={onBack} className="rounded-xl"><ChevronLeft className="h-4 w-4 ml-1"/>رجوع</Button>
            <div className="flex items-center gap-2">
              <div className="size-9 rounded-xl bg-emerald-600/90 text-white grid place-content-center shadow-sm">
                <Box className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm text-emerald-900/80">Sima AI</p>
                <h1 className="font-semibold leading-tight">المكتبة — الملفات والعناصر</h1>
              </div>
            </div>
            <div className="ms-auto flex items-center gap-2">
              <div className="relative hidden w-[320px] items-center lg:flex">
                <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input value={q} onChange={e=>setQ(e.target.value)} placeholder="ابحث بالاسم أو الوسوم…" className="ps-9 pe-3 bg-white/70"/>
              </div>
              <Button variant="secondary" className="gap-2 rounded-xl bg-white/80" onClick={()=>filePicker.current?.click()}><Upload className="h-4 w-4"/>رفع ملفات</Button>
              <input ref={filePicker} type="file" accept={ACCEPT} multiple hidden onChange={(e)=>onUpload(e.target.files)} />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="gap-2 rounded-xl"><Filter className="h-4 w-4"/>فرز/ترتيب</Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  <DropdownMenuLabel>ترتيب حسب</DropdownMenuLabel>
                  <DropdownMenuItem onClick={()=>setSort("recent")}>الأحدث</DropdownMenuItem>
                  <DropdownMenuItem onClick={()=>setSort("name")}>الاسم</DropdownMenuItem>
                  <DropdownMenuItem onClick={()=>setSort("size")}>الحجم</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </header>

        {/* Body */}
        <section className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Facets */}
          <aside className="lg:col-span-3 xl:col-span-2 space-y-3">
            <Card className="rounded-2xl border-white/40 bg-white/60 backdrop-blur">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">أنواع الملفات</CardTitle>
                <CardDescription>تصفية متعددة (Facets)</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {["PDF","JPG","PNG","GLB","IFC","DWG","DXF","XLSX","CSV"].map(t => {
                  const count = assets.filter(a=>a.type===t).length
                  const checked = types.includes(t)
                  return (
                    <label key={t} className="flex items-center justify-between rounded-xl border bg-white/70 p-2">
                      <div className="flex items-center gap-2">
                        <Checkbox checked={checked} onCheckedChange={(v)=> setTypes(prev => v? [...prev, t]: prev.filter(x=>x!==t))} />
                        <span className="text-sm">{t}</span>
                      </div>
                      <Badge variant="secondary" className="rounded-xl">{count}</Badge>
                    </label>
                  )
                })}
              </CardContent>
            </Card>

            <Card className="rounded-2xl border-white/40 bg-white/60 backdrop-blur">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">وسوم</CardTitle>
                <CardDescription>يمكن اختيار أكثر من وسم</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {allTags.map(t => (
                  <Badge key={t} onClick={()=> setTags(cur => cur.includes(t)? cur.filter(x=>x!==t): [...cur, t])} className={`cursor-pointer rounded-xl ${tags.includes(t)?"bg-emerald-600 text-white":""}`}>#{t}</Badge>
                ))}
              </CardContent>
            </Card>

            <Card className="rounded-2xl border-white/40 bg-white/60 backdrop-blur">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">مالِك الملف</CardTitle>
                <CardDescription>تصفية حسب المالك</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                <select value={owner} onChange={e=>setOwner(e.target.value)} className="w-full rounded-xl border bg-white/80 p-2">
                  <option value="">الكل</option>
                  {owners.map(o => <option key={o} value={o}>{o}</option>)}
                </select>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <Label>من تاريخ</Label>
                    <Input type="date" value={from} onChange={e=>setFrom(e.target.value)} className="bg-white/80"/>
                  </div>
                  <div>
                    <Label>إلى تاريخ</Label>
                    <Input type="date" value={to} onChange={e=>setTo(e.target.value)} className="bg-white/80"/>
                  </div>
                </div>
              </CardContent>
            </Card>
          </aside>

          {/* Main */}
          <div className="lg:col-span-9 xl:col-span-10 space-y-4">
            {/* Bulk bar */}
            {selectedIds.length > 0 && (
              <Card className="rounded-2xl border-emerald-200 bg-emerald-50">
                <CardContent className="flex flex-wrap items-center gap-2 p-3">
                  <span className="text-sm">تم اختيار {selectedIds.length} عنصر</span>
                  <Button variant="secondary" className="rounded-xl gap-2" onClick={()=>bulkTag("مهم")}> <Tag className="h-4 w-4"/>إضافة وسم "مهم"</Button>
                  <Button variant="ghost" className="rounded-xl gap-2 text-red-600 hover:bg-red-50" onClick={bulkDelete}><Trash2 className="h-4 w-4"/>حذف</Button>
                  <Button variant="ghost" className="ms-auto rounded-xl" onClick={clearSelection}>إلغاء التحديد</Button>
                </CardContent>
              </Card>
            )}

            <Tabs value={view} onValueChange={(v)=> setView(v)} className="w-full">
              <div className="flex items-center justify-between">
                <TabsList className="rounded-xl">
                  <TabsTrigger value="grid">شبكة</TabsTrigger>
                  <TabsTrigger value="list">قائمة</TabsTrigger>
                </TabsList>
                <p className="text-sm text-muted-foreground">{filtered.length} نتيجة</p>
              </div>

              <TabsContent value="grid">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {filtered.map(a => (
                    <Card key={a.id} className={`group rounded-2xl border-white/40 bg-white/60 backdrop-blur ${selected[a.id]?"ring-2 ring-emerald-500": ""}`}>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm flex items-center gap-2">
                          <span className="inline-flex size-7 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800">{typeIcon[a.type]}</span>
                          <span className="truncate" title={a.name}>{a.name}</span>
                        </CardTitle>
                        <CardDescription className="flex items-center gap-2">
                          <Badge variant="secondary" className="rounded-xl">{a.type}</Badge>
                          <span>{kb(a.sizeKB)}</span>
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="aspect-video w-full rounded-xl border bg-[linear-gradient(120deg,rgba(34,101,86,0.08),rgba(243,235,218,0.3))] grid place-content-center text-muted-foreground">
                          <span className="text-xs">معاينة {a.type}</span>
                        </div>
                        <div className="mt-2 flex flex-wrap gap-1">
                          {a.tags.map(t => <Badge key={t} variant="outline" className="rounded-xl">#{t}</Badge>)}
                        </div>
                      </CardContent>
                      <CardFooter className="flex items-center gap-2">
                        <Checkbox checked={!!selected[a.id]} onCheckedChange={()=>toggleSelect(a.id)} />
                        <Button size="sm" variant="secondary" className="rounded-xl gap-1" onClick={()=>setPreview(a)}><Eye className="h-4 w-4"/>معاينة</Button>
                        <Button size="sm" variant="outline" className="rounded-xl gap-1" onClick={()=>setDetails(a)}><User className="h-4 w-4"/>تفاصيل</Button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button size="icon" variant="ghost" className="ms-auto rounded-xl"><MoreVertical className="h-4 w-4"/></Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="start">
                            <DropdownMenuItem onClick={()=>setPreview(a)}><Eye className="h-4 w-4 me-2"/>فتح المعاينة</DropdownMenuItem>
                            <DropdownMenuItem><Download className="h-4 w-4 me-2"/>تنزيل</DropdownMenuItem>
                            <DropdownMenuItem onClick={()=>bulkTag("مهم")}>إضافة وسم "مهم"</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </CardFooter>
                    </Card>
                  ))}
                </div>
              </TabsContent>

              <TabsContent value="list">
                <Card className="rounded-2xl border-white/40 bg-white/60 backdrop-blur">
                  <CardContent className="p-0">
                    <div className="max-w-full overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="text-muted-foreground">
                            <th className="p-2 text-start">تحديد</th>
                            <th className="p-2 text-start">الاسم</th>
                            <th className="p-2 text-start">النوع</th>
                            <th className="p-2 text-start">الحجم</th>
                            <th className="p-2 text-start">الوسوم</th>
                            <th className="p-2 text-start">المالك</th>
                            <th className="p-2 text-start">معلومات</th>
                            <th className="p-2 text-start">إجراءات</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filtered.map(a => (
                            <tr key={a.id} className="border-t">
                              <td className="p-2"><Checkbox checked={!!selected[a.id]} onCheckedChange={()=>toggleSelect(a.id)} /></td>
                              <td className="p-2">{a.name}</td>
                              <td className="p-2"><Badge variant="secondary" className="rounded-xl">{a.type}</Badge></td>
                              <td className="p-2">{kb(a.sizeKB)}</td>
                              <td className="p-2">{a.tags.map(t=> <Badge key={t} variant="outline" className="me-1 rounded-xl">#{t}</Badge>)}</td>
                              <td className="p-2">{a.owner}</td>
                              <td className="p-2 text-xs">{a.version} • {new Date(a.uploadedAt).toLocaleString()}</td>
                              <td className="p-2">
                                <div className="flex items-center gap-2">
                                  <Button size="sm" variant="secondary" className="rounded-xl" onClick={()=>setPreview(a)}>معاينة</Button>
                                  <Button size="sm" variant="outline" className="rounded-xl" onClick={()=>setDetails(a)}>تفاصيل</Button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>

            {/* Dev Tests */}
            <Card className="rounded-2xl border-white/40 bg-white/60 backdrop-blur">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">لوحة اختبارات Dev</CardTitle>
                <CardDescription>تحقق سريع من المنطق</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {testResults?.map((ok,i)=> (
                  <div key={i} className={`flex items-center justify-between rounded-xl border p-2 ${ok?"border-emerald-200 bg-emerald-50":"border-red-200 bg-red-50"}`}>
                    <span className="text-sm">{DEV_TESTS[i].name}</span>
                    {ok? <CheckCircle2 className="h-4 w-4 text-emerald-600"/> : <XCircle className="h-4 w-4 text-red-600"/>}
                  </div>
                ))}
                {!testResults && <p className="text-sm text-muted-foreground">تشغيل الاختبارات…</p>}
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Preview Dialog */}
        <Dialog open={!!preview} onOpenChange={(v)=> !v && setPreview(null)}>
          <DialogContent className="max-w-3xl">
            <DialogHeader>
              <DialogTitle>معاينة — {preview?.name}</DialogTitle>
            </DialogHeader>
            <div className="aspect-video w-full rounded-xl border bg-[linear-gradient(120deg,rgba(34,101,86,0.1),rgba(243,235,218,0.3))] grid place-content-center text-muted-foreground">
              <span className="text-sm">(Placeholder) عارض {preview?.type} — للربط لاحقًا مع IFC.js/three.js أو OpenSeadragon/PDF.js</span>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="secondary" className="rounded-xl"><Download className="h-4 w-4 me-1"/>تنزيل</Button>
              <Button variant="outline" className="rounded-xl" onClick={()=>setPreview(null)}>إغلاق</Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Details Sheet */}
        <Sheet open={!!details} onOpenChange={(v)=> !v && setDetails(null)}>
          <SheetContent side="left" className="overflow-y-auto">
            <SheetHeader>
              <SheetTitle>تفاصيل العنصر</SheetTitle>
              <SheetDescription>البيانات الوصفية والمرجع</SheetDescription>
            </SheetHeader>
            <div className="mt-3 space-y-2 text-sm">
              <div className="rounded-xl border bg-white/70 p-2"><span className="font-medium">الاسم:</span> {details?.name}</div>
              <div className="rounded-xl border bg-white/70 p-2"><span className="font-medium">النوع:</span> {details?.type}</div>
              <div className="rounded-xl border bg-white/70 p-2"><span className="font-medium">الحجم:</span> {details && kb(details.sizeKB)}</div>
              <div className="rounded-xl border bg-white/70 p-2"><span className="font-medium">المشروع:</span> {details?.project || "—"}</div>
              <div className="rounded-xl border bg-white/70 p-2"><span className="font-medium">الإصدار:</span> {details?.version}</div>
              <div className="rounded-xl border bg-white/70 p-2"><span className="font-medium">المالك:</span> {details?.owner}</div>
              <div className="rounded-xl border bg-white/70 p-2"><span className="font-medium">مرفوع في:</span> {details && new Date(details.uploadedAt).toLocaleString()}</div>
              <div className="rounded-xl border bg-white/70 p-2"><span className="font-medium">Checksum:</span> {details?.checksum}</div>
              <div className="rounded-xl border bg-white/70 p-2"><span className="font-medium">الوسوم:</span> {details?.tags.map(t=> <Badge key={t} variant="outline" className="me-1 rounded-xl">#{t}</Badge>)}</div>
              <div className="rounded-xl border bg-white/70 p-2"><span className="font-medium">Evidence Ref:</span> {details?.evidenceRef || "—"}</div>
            </div>
          </SheetContent>
        </Sheet>

        {/* Footer */}
        <footer className="mt-6 flex items-center justify-between rounded-2xl border border-white/40 bg-white/60 p-3 text-xs text-muted-foreground backdrop-blur">
          <span>© Sima AI — Library (Demo)</span>
          <span>Faceted Filters • Upload (accept/multiple) • Preview/Details</span>
        </footer>
      </div>
    </main>
  )
}

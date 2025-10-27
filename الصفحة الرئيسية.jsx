import React, { useMemo, useState, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Check, ChevronLeft, Plus, ShieldCheck, User, FileCheck2 } from "lucide-react";

/**
 * Sima AI — Screen 4: User Home (after onboarding)
 * This is the first page the user sees *after* completing Profile Completion.
 * No dashboard modules here – only personal overview & shortcuts.
 * Style: Glass Light V2 + RTL
 */

const tokens = { bg: "#eef2f6", accent: "#4663ff" };

export default function UserHome({
  user = { name: "ضيف Sima", email: "guest@example.com", avatarUrl: "" },
  roles = ["viewer"],
  workspace = { id: "w_ksa", name: "Saudi Architecture – Sima" },
  completion = 80,
  onGoDashboard,
  onStartProject,
  onOpenCertificates,
  onOpenTeam,
  onEditProfile,
}){
  const roleBadges = roles.map((r,i)=> <Badge key={i} variant="outline">{ROLE_LABELS[r] || r}</Badge>);

  const tips = useMemo(()=>[
    "ابدأ مشروعًا جديدًا وارفع القواعد/المخططات.",
    "استخدم الشات لشرح أسباب التقييم واطلب توصيات.",
    "عند الوصول ≥ 90% يمكنك إصدار الشهادة.",
  ],[]);

  return (
    <div dir="rtl" className="min-h-screen" style={{ background: tokens.bg }}>
      <div className="max-w-6xl mx-auto px-6 py-8">
        <Topbar />

        <div className="grid lg:grid-cols-12 gap-6 mt-6">
          {/* Left column */}
          <div className="lg:col-span-7 space-y-6">
            {/* Welcome & Identity */}
            <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl">
              <CardHeader className="pb-2"><CardTitle>مرحبًا، {user.name}</CardTitle></CardHeader>
              <CardContent>
                <div className="flex items-center gap-4">
                  <AvatarMono name={user.name} url={user.avatarUrl} />
                  <div className="grow">
                    <div className="text-slate-700 text-sm">{user.email} — {workspace.name}</div>
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      {roleBadges}
                      <Badge variant="secondary" className="ml-2"><ShieldCheck className="w-3 h-3 ml-1 inline"/> صلاحيات مفعّلة</Badge>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="secondary" onClick={onEditProfile}>تعديل الملف</Button>
                    <Button variant="outline" onClick={onOpenTeam}>الفريق</Button>
                  </div>
                </div>
                <Separator className="my-4"/>
                <div>
                  <div className="text-xs text-slate-500 mb-1">اكتمال حسابك</div>
                  <Progress value={completion} />
                </div>
              </CardContent>
            </Card>

            {/* Quick Start */}
            <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl">
              <CardHeader className="pb-2"><CardTitle>البداية السريعة</CardTitle></CardHeader>
              <CardContent>
                <div className="grid sm:grid-cols-2 gap-3">
                  <Button className="w-full" onClick={onStartProject}><Plus className="w-4 h-4 ml-1"/> مشروع جديد</Button>
                  <Button variant="outline" className="w-full" onClick={onGoDashboard}><ChevronLeft className="w-4 h-4 ml-1"/> الانتقال للوحة التحكم</Button>
                </div>
                <ul className="list-disc pr-5 text-sm text-slate-700 mt-4 space-y-1">
                  {tips.map((t,i)=> <li key={i}>{t}</li>)}
                </ul>
              </CardContent>
            </Card>

            {/* Certificates preview */}
            <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl">
              <CardHeader className="pb-2"><CardTitle>شهاداتي الأخيرة</CardTitle></CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-right">المشروع</TableHead>
                      <TableHead className="text-right">الطراز</TableHead>
                      <TableHead className="text-right">الدرجة</TableHead>
                      <TableHead className="text-right">الحالة</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[['نجدي مركزي — فيلا سكنية','نجدي مركزي','92%','صالح'],['ساحل شرقي — مبنى تجاري','ساحل شرقي','88%','قابل للمراجعة']].map((row,i)=> (
                      <TableRow key={i}>
                        <TableCell>{row[0]}</TableCell>
                        <TableCell>{row[1]}</TableCell>
                        <TableCell>{row[2]}</TableCell>
                        <TableCell><Badge variant={row[3]==='صالح'?'success':'secondary'}>{row[3]}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <div className="flex justify-end mt-3">
                  <Button variant="secondary" onClick={onOpenCertificates}><FileCheck2 className="w-4 h-4 ml-1"/> فتح مركز الشهادات</Button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right column */}
          <div className="lg:col-span-5 space-y-6">
            {/* Notifications */}
            <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl">
              <CardHeader className="pb-2"><CardTitle>التنبيهات</CardTitle></CardHeader>
              <CardContent>
                <ul className="list-disc pr-5 text-sm space-y-1">
                  <li>لديك دعوة للانضمام إلى فريق "East Coast Studio".</li>
                  <li>توقيعك غير مرفوع — لن يظهر بالشهادة.</li>
                </ul>
              </CardContent>
            </Card>

            {/* Preferences */}
            <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl">
              <CardHeader className="pb-2"><CardTitle>تفضيلات سريعة</CardTitle></CardHeader>
              <CardContent>
                <div className="space-y-3 text-sm">
                  <div className="flex items-center justify-between"><span>اللغة العربية</span><Switch defaultChecked /></div>
                  <div className="flex items-center justify-between"><span>تنبيهات البريد</span><Switch defaultChecked /></div>
                  <div className="flex items-center justify-between"><span>حفظ تلقائي للقواعد</span><Switch /></div>
                </div>
              </CardContent>
            </Card>

            {/* Help */}
            <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl">
              <CardHeader className="pb-2"><CardTitle>مساعدة</CardTitle></CardHeader>
              <CardContent>
                <ul className="list-disc pr-5 text-sm text-slate-700 space-y-1">
                  <li>كيف أحصل على 90%+؟ حقق must & should وابتعد عن avoid.</li>
                  <li>أين أجد القواعد؟ من لوحة التحكم → تحميل القواعد.</li>
                  <li>كيف أُصدر شهادة؟ من تبويب التقرير → طباعة/حفظ PDF.</li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>

        <style>{`:root{--accent:${tokens.accent}}`}</style>
      </div>
    </div>
  );
}

function Topbar(){
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl bg-white border border-slate-200 shadow-sm grid place-items-center">
          <img src="/sima-logo.svg" alt="Sima AI" className="w-6 h-6" />
        </div>
        <div className="text-slate-900 font-semibold">Sima AI</div>
      </div>
      <div className="flex items-center gap-2">
        <Input placeholder="ابحث عن مشروع أو شهادة" className="w-72" />
        <Button variant="outline">بحث</Button>
      </div>
    </div>
  );
}

function AvatarMono({ name, url }){
  const ch = (name || "?").trim().slice(0,1).toUpperCase();
  return (
    <div className="h-14 w-14 rounded-2xl bg-slate-800 text-white grid place-items-center font-semibold overflow-hidden">
      {url ? <img src={url} alt="avatar" className="w-full h-full object-cover"/> : ch}
    </div>
  );
}

const ROLE_LABELS = { owner: 'مالك', admin: 'مشرف', architect: 'مهندس معماري', reviewer: 'مراجع', viewer: 'عارض' };

// ---- Self tests (lightweight) ----
export function __tests__(){
  const roles = ['architect','reviewer'];
  const lbls = roles.map(r=> ROLE_LABELS[r]);
  return { pass: lbls[0]==='مهندس معماري' && lbls[1]==='مراجع', sample: lbls };
}

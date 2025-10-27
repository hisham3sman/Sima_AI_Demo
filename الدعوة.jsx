import React, { useEffect, useMemo, useState, useId } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, } from "@/components/ui/alert-dialog";
import { CheckCircle2, ShieldCheck, Users2, LockKeyhole, ChevronLeft, Info, RefreshCw } from "lucide-react";

/**
 * Sima AI — Screen 2: Invite Verify & Auto Roles
 * Flow: receives a valid invite code from Screen 1 → verifies → shows resolved identity & roles
 * UI: Glass Light V2 aesthetic, RTL, no dashboard content here
 */

const tokens = { bg: "#eef2f6", accent: "#4663ff" };

export default function InviteRolesGate({ initialCode = "", onNext, onBack }){
  const [code, setCode] = useState((initialCode || "").toUpperCase());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [invite, setInvite] = useState(null); // { user, workspace, roles, policies }
  const [showConfirm, setShowConfirm] = useState(false);

  useEffect(() => {
    if (!code || code.length !== 6) return;
    verify();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  async function verify(){
    try{
      setLoading(true); setError("");
      const res = await verifyInviteCode(code);
      setInvite(res);
    }catch(e){
      setInvite(null); setError(String(e.message || e));
    }finally{ setLoading(false); }
  }

  function proceed(){
    if (!invite) return;
    setShowConfirm(false);
    if (typeof onNext === 'function') onNext({ invite, code });
  }

  const effective = useMemo(()=> invite ? computeEffective(invite.roles) : null, [invite]);

  return (
    <div dir="rtl" className="min-h-screen" style={{ background: tokens.bg }}>
      <div className="max-w-6xl mx-auto px-6 py-8">
        <Topbar onBack={onBack} />

        <div className="grid lg:grid-cols-12 gap-6 mt-6">
          {/* Left: summary & identity */}
          <div className="lg:col-span-7 space-y-6">
            <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl">
              <CardHeader className="pb-2"><CardTitle>التحقُّق من الدعوة</CardTitle></CardHeader>
              <CardContent>
                <div className="flex flex-wrap items-end gap-3">
                  <div className="grow max-w-sm">
                    <label className="block text-sm text-slate-600 mb-1">رمز الدعوة (6 محارف)</label>
                    <Input value={code} onChange={(e)=> setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0,6))} placeholder="ABC123" />
                  </div>
                  <Button onClick={verify} disabled={loading || code.length!==6} className="whitespace-nowrap">{loading? 'جاري التحقُّق…' : 'تحقُّق'}</Button>
                  {invite && <Badge variant="secondary" className="h-10 grid place-items-center"><CheckCircle2 className="w-4 h-4 ml-1"/> صالح</Badge>}
                </div>

                {error && <div className="mt-3 text-sm text-rose-700 flex items-center gap-2"><Info className="w-4 h-4"/> {error}</div>}

                <Separator className="my-4"/>

                {!invite && (
                  <div className="text-sm text-slate-600">أدخل الرمز واضغط تحقُّق لعرض بياناتك وصلاحياتك تلقائيًا. هذه الصفحة لا تسمح بتعديل الصلاحيات يدويًا.</div>
                )}

                {invite && (
                  <div className="space-y-4">
                    <div className="flex items-center gap-3">
                      <AvatarMono name={invite.user.name} />
                      <div>
                        <div className="text-lg font-semibold">{invite.user.name}</div>
                        <div className="text-slate-600 text-sm">{invite.user.email} — {invite.workspace.name}</div>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {invite.roles.map((r,i)=>(<Badge key={i} variant="outline">{ROLE_LABELS[r] || r}</Badge>))}
                      <Badge variant="secondary" className="ml-2"><ShieldCheck className="w-3 h-3 ml-1 inline"/> تعيين تلقائي</Badge>
                    </div>

                    <div className="rounded-2xl border bg-white p-4">
                      <div className="text-sm text-slate-700 mb-2">نظرة عامة على الصلاحيات الفعّالة</div>
                      <PermissionsMatrix effective={effective} />
                    </div>

                    <div className="text-xs text-slate-500">الصلاحيات تُشتق تلقائيًا من الأدوار المعيّنة في الدعوة. لا تقلق، يمكنك لاحقًا طلب ترقية من مسؤول المساحة.</div>
                  </div>
                )}
              </CardContent>
            </Card>

            {invite && (
              <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl">
                <CardHeader className="pb-2"><CardTitle>السياسات المُلخّصة</CardTitle></CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-right">السياسة</TableHead>
                        <TableHead className="text-right">الوصف</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {invite.policies.map((p, i)=> (
                        <TableRow key={i}>
                          <TableCell>{p.id}</TableCell>
                          <TableCell className="text-slate-600">{p.desc}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Right: next actions */}
          <div className="lg:col-span-5 space-y-6">
            <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl">
              <CardHeader className="pb-2"><CardTitle>خطوة تالية</CardTitle></CardHeader>
              <CardContent>
                <ol className="list-decimal pr-5 text-slate-700 space-y-1">
                  <li>التحقُّق من الدعوة وتعيين الصلاحيات تلقائيًا</li>
                  <li>إكمال البيانات الشخصية (الاسم، الجهة، الهاتف…)</li>
                  <li>الدخول إلى صفحتك (بدون الذهاب للوحة التحكم الآن)</li>
                </ol>
                <Separator className="my-4"/>
                <div className="text-sm text-slate-600">جاهز للمتابعة؟ سننتقل إلى شاشة "إكمال البيانات".</div>
                <Button className="w-full mt-3" disabled={!invite} onClick={()=> setShowConfirm(true)}>متابعة لإكمال البيانات</Button>
                <Button variant="outline" className="w-full mt-2" onClick={verify} disabled={loading || !code}><RefreshCw className="w-4 h-4 ml-1"/> إعادة التحقق</Button>
                <Button variant="ghost" className="w-full mt-2" onClick={onBack}><ChevronLeft className="w-4 h-4 ml-1"/> رجوع</Button>
              </CardContent>
            </Card>

            <Card className="rounded-3xl border bg-white/70 backdrop-blur-xl">
              <CardHeader className="pb-2"><CardTitle>انطباع عام</CardTitle></CardHeader>
              <CardContent>
                <div className="text-sm text-slate-600">تم ضبط الصفحة بحسب أسلوب Glass Light V2: حدود ناعمة، خلفية فاتحة، وبطاقات زجاجية.</div>
                <div className="mt-3">
                  <div className="text-xs text-slate-500 mb-1">اكتمال الخطوة</div>
                  <Progress value={invite? 100 : 33} />
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        <style>{`:root{--accent:${tokens.accent}}`}</style>
      </div>

      {/* Confirmation */}
      <AlertDialog open={showConfirm} onOpenChange={setShowConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>متابعة لإكمال البيانات؟</AlertDialogTitle>
            <AlertDialogDescription>
              سيتم الانتقال إلى الشاشة التالية لإكمال ملفك. الصلاحيات المعروضة ستُطبق على حسابك.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction onClick={proceed}>متابعة</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Topbar({ onBack }){
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl bg-white border border-slate-200 shadow-sm grid place-items-center">
          <LogoGlyph />
        </div>
        <div className="text-slate-900 font-semibold">Sima AI</div>
      </div>
      <div className="flex items-center gap-2">
        {onBack && <Button variant="ghost" onClick={onBack}><ChevronLeft className="w-4 h-4 ml-1"/>رجوع</Button>}
      </div>
    </div>
  );
}

function LogoGlyph(){
  return (
    <svg viewBox="0 0 40 40" className="w-6 h-6"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#c3d4ff"/><stop offset="100%" stopColor="#ffd9c6"/></linearGradient></defs><rect x="0" y="0" width="40" height="40" rx="9" fill="url(#lg)"/></svg>
  );
}

function AvatarMono({ name }){
  const ch = (name || "?").trim().slice(0,1).toUpperCase();
  return (
    <div className="h-11 w-11 rounded-xl bg-slate-800 text-white grid place-items-center font-semibold">{ch}</div>
  );
}

const ROLE_LABELS = { owner: 'مالك', admin: 'مشرف', architect: 'مهندس معماري', reviewer: 'مراجع', viewer: 'عارض' };

const MODULES = [
  { id:'projects', name:'المشاريع' },
  { id:'rules', name:'القواعد' },
  { id:'reports', name:'التقارير' },
  { id:'team', name:'الفريق' },
  { id:'studio3d', name:'استوديو 3D' },
  { id:'library', name:'المكتبة' },
  { id:'chat', name:'الشات' },
];

const ROLE_MATRIX = {
  owner:   { projects:'crud', rules:'crud', reports:'crud', team:'crud', studio3d:'crud', library:'crud', chat:'crud' },
  admin:   { projects:'crud', rules:'crud', reports:'crud', team:'cru',  studio3d:'cru',  library:'cru',  chat:'cru'  },
  architect:{ projects:'cru',  rules:'cru',  reports:'cru',  team:'r',    studio3d:'cru',  library:'cru',  chat:'cru'  },
  reviewer:{ projects:'r',     rules:'r',     reports:'cru',  team:'r',    studio3d:'r',    library:'r',    chat:'cru'  },
  viewer:  { projects:'r',     rules:'r',     reports:'r',     team:'r',    studio3d:'r',    library:'r',    chat:'r'    },
};

function computeEffective(roles){
  const eff = {};
  for (const m of MODULES) eff[m.id] = '';
  for (const r of roles){
    const m = ROLE_MATRIX[r] || {};
    for (const k of Object.keys(m)){
      eff[k] = mergePerm(eff[k], m[k]);
    }
  }
  return eff;
}
function mergePerm(a,b){
  const set = new Set((a||'').split('').concat((b||'').split('')).filter(Boolean));
  return Array.from(set).sort().join(''); // e.g. 'cru' or 'crud'
}

function PermissionsMatrix({ effective }){
  if (!effective) return null;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="text-right">الوحدة</TableHead>
          <TableHead className="text-center">عرض</TableHead>
          <TableHead className="text-center">إنشاء</TableHead>
          <TableHead className="text-center">تعديل</TableHead>
          <TableHead className="text-center">حذف</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {MODULES.map((m)=>{
          const p = effective[m.id] || '';
          return (
            <TableRow key={m.id}>
              <TableCell>{m.name}</TableCell>
              <TableCell className="text-center">{flag(p,'r')}</TableCell>
              <TableCell className="text-center">{flag(p,'c')}</TableCell>
              <TableCell className="text-center">{flag(p,'u')}</TableCell>
              <TableCell className="text-center">{flag(p,'d')}</TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

function flag(perms, ch){
  const on = perms.includes(ch);
  return (
    <span className={`inline-flex items-center justify-center w-7 h-7 rounded-lg text-xs ${on? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-400 border border-slate-200'}`}>
      {on? '✓' : '—'}
    </span>
  );
}

// -------- Mock API (replace with real backend integration) --------
async function verifyInviteCode(code){
  await sleep(550);
  if (!/^[A-Z0-9]{6}$/.test(code)) throw new Error('رمز غير صالح');
  // Example mapping: first char decides a role (for demo). Replace with server result.
  const ch = code[0];
  let roles = ['viewer'];
  if ('ABC'.includes(ch)) roles = ['architect','reviewer'];
  else if ('DEF'.includes(ch)) roles = ['admin'];
  else if ('XYZ'.includes(ch)) roles = ['owner'];

  return {
    user: { id:'u_123', name:'ضيف Sima', email:'guest@example.com' },
    workspace: { id:'w_ksa', name:'Saudi Architecture – Sima' },
    roles,
    policies: [
      { id:'p-read-ksa',  desc:'الوصول للطرز السعودية وقراءة القواعد' },
      { id:'p-report',    desc:'إصدار تقارير وشهادات قراءة/تحميل' },
      { id:'p-chat',      desc:'استخدام مساعد Sima داخل المشاريع' },
    ],
  };
}

function sleep(ms){ return new Promise(r=>setTimeout(r,ms)); }

// ---- Tiny self tests (kept in-page, non-breaking) ----
export function __tests__(){
  const cases = [
    { code:'ABC123', expectRoles:['architect','reviewer'] },
    { code:'DEF999', expectRoles:['admin'] },
    { code:'XYZ000', expectRoles:['owner'] },
    { code:'KSA111', expectRoles:['viewer'] },
  ];
  const results = cases.map(c => ({ in:c.code, got: mapRoles(c.code[0]), expect:c.expectRoles }));
  const pass = results.every(r => arraysEq(r.got, r.expect));
  return { pass, results };
}
function mapRoles(ch){
  if ('ABC'.includes(ch)) return ['architect','reviewer'];
  if ('DEF'.includes(ch)) return ['admin'];
  if ('XYZ'.includes(ch)) return ['owner'];
  return ['viewer'];
}
function arraysEq(a,b){ return a.length===b.length && a.every((x,i)=>x===b[i]); }

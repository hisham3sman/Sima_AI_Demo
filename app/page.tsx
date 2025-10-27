"use client"

import { useState } from 'react'
import UserHome from "../الصفحة الرئيسية"
import Dashboard from "../لوحة التحكم"
import CreateProject from "../انشاء مشروع"
import Certificates from "../التوصيات والتطبيق بالذكاء وطلب الشهادة"
import Profile from "../اكمال البيانات"
import FullDashboard from "../sima_ai_full_dashboard_final_v_2"
import Multilingual from "../sima_ai_multilingual_polished_copy_advanced_animations"
import Projects from "../بطاقة المشروع"
import Library from "../المكتبات والملفات"
import Teams from "../ادارة الفريق"
import Reports from "../التحليل العميق"

export default function SyntheticV0PageForDeployment() {
  const [currentScreen, setCurrentScreen] = useState('home')

  const goHome = () => setCurrentScreen('home')
  const goDashboard = () => setCurrentScreen('dashboard')
  const goCreateProject = () => setCurrentScreen('createProject')
  const goCertificates = () => setCurrentScreen('certificates')
  const goProfile = () => setCurrentScreen('profile')
  const goFullDashboard = () => setCurrentScreen('fullDashboard')
  const goMultilingual = () => setCurrentScreen('multilingual')
  const goProjects = () => setCurrentScreen('projects')
  const goLibrary = () => setCurrentScreen('library')
  const goTeams = () => setCurrentScreen('teams')
  const goReports = () => setCurrentScreen('reports')
  const goSettings = () => setCurrentScreen('settings')
  const goSecurity = () => setCurrentScreen('security')
  const goLogout = () => alert('تم تسجيل الخروج')

  switch (currentScreen) {
    case 'home':
      return <UserHome onGoDashboard={goDashboard} onStartProject={goCreateProject} onOpenCertificates={goCertificates} onEditProfile={goProfile} onOpenTeam={goTeams} />
    case 'dashboard':
      return <Dashboard onGoHome={goHome} onGoProjects={goProjects} onGoLibrary={goLibrary} onGoTeams={goTeams} onGoReports={goReports} onGoCertificates={goCertificates} onGoCreateProject={goCreateProject} onGoSettings={goSettings} onGoSecurity={goSecurity} onLogout={goLogout} onGoMultilingual={goMultilingual} />
    case 'createProject':
      return <CreateProject onGoHome={goHome} />
    case 'certificates':
      return <Certificates onBack={goDashboard} />
    case 'profile':
      return <Profile onBack={goDashboard} />
    case 'fullDashboard':
      return <FullDashboard onGoHome={goHome} />
    case 'multilingual':
      return <Multilingual onGoHome={goDashboard} />
    case 'projects':
      return <Projects onBack={goDashboard} />
    case 'library':
      return <Library onBack={goDashboard} />
    case 'teams':
      return <Teams onBack={goDashboard} />
    case 'reports':
      return <Reports onBack={goDashboard} />
    case 'settings':
      return <SettingsPage onBack={goDashboard} />
    case 'security':
      return <SecurityPage onBack={goDashboard} />
    default:
      return <UserHome onGoDashboard={goDashboard} onStartProject={goCreateProject} onOpenCertificates={goCertificates} onEditProfile={goProfile} onOpenTeam={goTeams} />
  }
}

// Inline minimal pages to ensure Settings and Security are functional

type SimplePageProps = { onBack: () => void }

function SettingsPage({ onBack }: SimplePageProps) {
  return (
    <main dir="rtl" className="min-h-dvh bg-[radial-gradient(70%_60%_at_100%_0%,rgba(34,101,86,0.08),transparent),radial-gradient(60%_50%_at_0%_100%,rgba(206,120,132,0.08),transparent)]">
      <div className="mx-auto max-w-[900px] px-4 py-6">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-xl font-semibold">الإعدادات</h1>
          <button onClick={onBack} className="rounded-xl border px-3 py-1.5">رجوع</button>
        </div>
        <div className="space-y-4 bg-white/70 rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span>اللغة الافتراضية</span>
            <select defaultValue="ar" className="rounded-xl border bg-white/80 p-2">
              <option value="ar">العربية</option>
              <option value="en">English</option>
            </select>
          </div>
          <div className="flex items-center justify-between">
            <span>التنبيهات عبر البريد</span>
            <input type="checkbox" defaultChecked />
          </div>
          <div className="flex items-center justify-between">
            <span>وضع الواجهة الفاتح</span>
            <input type="checkbox" defaultChecked />
          </div>
        </div>
      </div>
    </main>
  )
}

function SecurityPage({ onBack }: SimplePageProps) {
  return (
    <main dir="rtl" className="min-h-dvh bg-[radial-gradient(70%_60%_at_100%_0%,rgba(34,101,86,0.08),transparent),radial-gradient(60%_50%_at_0%_100%,rgba(206,120,132,0.08),transparent)]">
      <div className="mx-auto max-w-[900px] px-4 py-6">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-xl font-semibold">الأمان</h1>
          <button onClick={onBack} className="rounded-xl border px-3 py-1.5">رجوع</button>
        </div>
        <div className="space-y-4 bg-white/70 rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span>تفعيل التحقق الثنائي (2FA)</span>
            <input type="checkbox" />
          </div>
          <div className="grid gap-2">
            <label>تغيير كلمة المرور</label>
            <input type="password" placeholder="كلمة مرور جديدة" className="rounded-xl border bg-white/80 p-2" />
            <button className="rounded-xl border px-3 py-1.5 w-fit">حفظ</button>
          </div>
          <div>
            <div className="font-medium mb-2">الجلسات النشطة</div>
            <ul className="list-disc pr-5 text-sm">
              <li>Windows • Chrome • جدة • الآن <button className="ml-2 underline">إنهاء</button></li>
              <li>iOS • Safari • الرياض • قبل 3 أيام <button className="ml-2 underline">إنهاء</button></li>
            </ul>
          </div>
        </div>
      </div>
    </main>
  )
}
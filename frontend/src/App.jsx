import { useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { hasChosenLanguage } from './i18n';
import { LanguageGate, LogoMark } from './components/Brand';
import PublicLayout from './layouts/PublicLayout';
import AppLayout from './layouts/AppLayout';
import Home from './pages/public/Home';
import Features from './pages/public/Features';
import HowItWorks from './pages/public/HowItWorks';
import Membership from './pages/public/Membership';
import Contact from './pages/public/Contact';
import Guide from './pages/public/Guide';
import Verify from './pages/public/Verify';
import { ForgotPassword, Login, Register } from './pages/auth/Auth';
import Dashboard from './pages/app/Dashboard';
import { BusinessDetail, BusinessForm, BusinessList } from './pages/app/Businesses';
import Contributions, { PaymentStatusPage, PaymentsPage } from './pages/app/Contributions';
import { Announcements, Events } from './pages/app/Communication';
import { ComplaintDetail, Complaints, DiscussionDetail, Discussions, Opportunities } from './pages/app/Engagement';
import { Certificates, Trainings } from './pages/app/Growth';
import { AuditLogs, Messages, Reports, Settings, Users } from './pages/app/Admin';
function Splash() {
  return (
    <div className="grid min-h-screen place-items-center bg-navy-950">
      <div className="flex flex-col items-center gap-4">
        <LogoMark size={64} className="animate-pulse" />
        <div className="h-1 w-24 overflow-hidden rounded bg-white/10">
          <div className="h-full w-1/2 animate-[shimmer_1s_infinite] bg-brand-400" />
        </div>
      </div>
    </div>
  );
}
function Protected({ children, roles }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <Splash />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname)}`} replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/app" replace />;
  return <>{children}</>;
}
function GuestOnly({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <Splash />;
  return user ? <Navigate to="/app" replace /> : <>{children}</>;
}
const STAFF = ['president', 'vice_president', 'coordinator', 'district_officer', 'admin'];
export default function App() {
  const [langChosen, setLangChosen] = useState(hasChosenLanguage());
  return (
    <>
      {!langChosen && <LanguageGate onDone={() => setLangChosen(true)} />}
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/features" element={<Features />} />
          <Route path="/how-it-works" element={<HowItWorks />} />
          <Route path="/membership" element={<Membership />} />
          <Route path="/verify" element={<Verify />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/guide" element={<Navigate to="/guide/rw" replace />} />
          <Route path="/guide/:lang" element={<Guide />} />
        </Route>
        <Route
          path="/login"
          element={
            <GuestOnly>
              <Login />
            </GuestOnly>
          }
        />
        <Route
          path="/register"
          element={
            <GuestOnly>
              <Register />
            </GuestOnly>
          }
        />
        <Route
          path="/forgot-password"
          element={
            <GuestOnly>
              <ForgotPassword />
            </GuestOnly>
          }
        />

        <Route
          path="/app"
          element={
            <Protected>
              <AppLayout />
            </Protected>
          }
        >
          <Route index element={<Dashboard />} />
          <Route path="businesses" element={<BusinessList />} />
          <Route path="businesses/new" element={<BusinessForm />} />
          <Route path="businesses/:id" element={<BusinessDetail />} />
          <Route path="businesses/:id/edit" element={<BusinessForm />} />
          <Route path="contributions" element={<Contributions />} />
          <Route
            path="payments"
            element={
              <Protected roles={STAFF}>
                <PaymentsPage />
              </Protected>
            }
          />
          <Route path="payments/:ref" element={<PaymentStatusPage />} />
          <Route path="announcements" element={<Announcements />} />
          <Route path="events" element={<Events />} />
          <Route path="discussions" element={<Discussions />} />
          <Route path="discussions/:id" element={<DiscussionDetail />} />
          <Route path="complaints" element={<Complaints />} />
          <Route path="complaints/:id" element={<ComplaintDetail />} />
          <Route path="trainings" element={<Trainings />} />
          <Route path="certificates" element={<Certificates />} />
          <Route path="opportunities" element={<Opportunities />} />
          <Route
            path="reports"
            element={
              <Protected roles={STAFF}>
                <Reports />
              </Protected>
            }
          />
          <Route
            path="users"
            element={
              <Protected roles={['admin', 'president', 'coordinator']}>
                <Users />
              </Protected>
            }
          />
          <Route
            path="messages"
            element={
              <Protected roles={['admin', 'president', 'coordinator']}>
                <Messages />
              </Protected>
            }
          />
          <Route
            path="audit"
            element={
              <Protected roles={['admin', 'president', 'coordinator']}>
                <AuditLogs />
              </Protected>
            }
          />
          <Route path="settings" element={<Settings />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

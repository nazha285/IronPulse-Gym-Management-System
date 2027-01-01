import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import AuthProvider from './AuthProvider'
import RequireRole from './components/RequireRole'
import DashboardLayout, { type NavItem } from './layouts/DashboardLayout'
import Activate from './pages/Activate'
import Landing from './pages/Landing'
import Login from './pages/Login'
import Register from './pages/Register'
import ManagerDashboard from './pages/manager/Dashboard'
import ManagerMembers from './pages/manager/Members'
import ManagerPayments from './pages/manager/Payments'
import ManagerPlans from './pages/manager/Plans'
import ManagerRooms from './pages/manager/Rooms'
import ManagerTrainers from './pages/manager/Trainers'
import ManagerQRCheckIn from './pages/manager/QRCheckIn'
import MemberOverviewPage from './pages/member/Overview'
import MemberPayments from './pages/member/Payments'
import MemberRooms from './pages/member/Rooms'
import TrainerMembers from './pages/trainer/Members'
import TrainerSchedule from './pages/trainer/Schedule'

const managerNav: NavItem[] = [
  { label: 'Dashboard', to: '/manager', icon: 'home', title: '👋 Welcome, Manager!', subtitle: "Here's what's happening at IronPulse today." },
  { label: 'Check-In (QR)', to: '/manager/qr-checkin', icon: 'scan', title: 'QR Check-in', subtitle: "Scan a member's digital pass and validate access." },
  { label: 'Members', to: '/manager/members', icon: 'users', title: 'Members', subtitle: 'Members join by signing up themselves.' },
  { label: 'Trainers', to: '/manager/trainers', icon: 'dumbbell', title: 'Trainers', subtitle: 'Trainers are invited by email and activate their own account.' },
  { label: 'Plans', to: '/manager/plans', icon: 'card', title: 'Plans', subtitle: 'Membership plans and personal training plans of your gym.' },
  { label: 'Payments', to: '/manager/payments', icon: 'dollar', title: 'Payments', subtitle: 'Payment history, totals per member and accepted methods.' },
  { label: 'Rooms & Equipment', to: '/manager/rooms', icon: 'grid', title: 'Rooms & Equipment', subtitle: 'Rooms of your gym, their equipment, and who uses them.' },
]
const trainerNav: NavItem[] = [
  { label: 'My Schedule', to: '/trainer', icon: 'calendar', title: "Let's make it count 💪", subtitle: 'Your coaching day at a glance.' },
  { label: 'My Members', to: '/trainer/members', icon: 'users', title: 'My Members', subtitle: 'Members assigned to you now, and your training history.' },
]
const memberNav: NavItem[] = [
  { label: 'Home', to: '/member', icon: 'home', title: 'Welcome back! 👋', subtitle: 'Your fitness journey at a glance.' },
  { label: 'Payments', to: '/member/payments', icon: 'dollar', title: 'My Payments', subtitle: 'Everything you have paid so far.' },
  { label: 'Rooms', to: '/member/rooms', icon: 'grid', title: 'Rooms & Equipment', subtitle: 'Rooms of your gym. Check in when you enter a room.' },
]

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/activate" element={<Activate />} />

          <Route element={<RequireRole role="manager" />}>
            <Route path="/manager" element={<DashboardLayout title="Manager" items={managerNav} />}>
              <Route index element={<ManagerDashboard />} />
              <Route path="members" element={<ManagerMembers />} />
              <Route path="trainers" element={<ManagerTrainers />} />
              <Route path="plans" element={<ManagerPlans />} />
              <Route path="payments" element={<ManagerPayments />} />
              <Route path="rooms" element={<ManagerRooms />} />
              <Route path="qr-checkin" element={<ManagerQRCheckIn />} />
            </Route>
          </Route>

          <Route element={<RequireRole role="trainer" />}>
            <Route path="/trainer" element={<DashboardLayout title="Trainer" items={trainerNav} />}>
              <Route index element={<TrainerSchedule />} />
              <Route path="members" element={<TrainerMembers />} />
            </Route>
          </Route>

          <Route element={<RequireRole role="member" />}>
            <Route path="/member" element={<DashboardLayout title="Member" items={memberNav} />}>
              <Route index element={<MemberOverviewPage />} />
              <Route path="payments" element={<MemberPayments />} />
              <Route path="rooms" element={<MemberRooms />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

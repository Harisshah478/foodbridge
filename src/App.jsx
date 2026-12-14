import { Route, Routes } from 'react-router-dom';
import { RequireRole } from './components.jsx';
import { Landing, Login, Signup, NotFound } from './pages/Public.jsx';
import { Profile, Notifications } from './pages/Shared.jsx';
import { DonorDashboard, PostDonation, DonationPosted, MyDonations, DonorDonationDetail } from './pages/Donor.jsx';
import { ReceiverDashboard, Browse, ReceiverDonationDetail, ClaimConfirm, MyPickups, History } from './pages/Receiver.jsx';
import { AdminDashboard, UserVerification, DonationsManagement } from './pages/Admin.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />

      <Route element={<RequireRole />}>
        <Route path="/profile" element={<Profile />} />
        <Route path="/notifications" element={<Notifications />} />
      </Route>

      <Route element={<RequireRole role="donor" />}>
        <Route path="/donor" element={<DonorDashboard />} />
        <Route path="/donor/post" element={<PostDonation />} />
        <Route path="/donor/posted/:id" element={<DonationPosted />} />
        <Route path="/donor/donations" element={<MyDonations />} />
        <Route path="/donor/donations/:id" element={<DonorDonationDetail />} />
      </Route>

      <Route element={<RequireRole role="receiver" />}>
        <Route path="/receiver" element={<ReceiverDashboard />} />
        <Route path="/receiver/browse" element={<Browse />} />
        <Route path="/receiver/donations/:id" element={<ReceiverDonationDetail />} />
        <Route path="/receiver/claim/:id" element={<ClaimConfirm />} />
        <Route path="/receiver/pickups" element={<MyPickups />} />
        <Route path="/receiver/history" element={<History />} />
      </Route>

      <Route element={<RequireRole role="admin" />}>
        <Route path="/admin" element={<AdminDashboard />} />
        <Route path="/admin/users" element={<UserVerification />} />
        <Route path="/admin/donations" element={<DonationsManagement />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

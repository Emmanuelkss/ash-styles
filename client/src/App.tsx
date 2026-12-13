import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import { PublicLayout, ScrollToTop } from "./components/layout/PublicLayout";
import { PageLoader } from "./components/ui";
import Home from "./pages/Home";

const Services = lazy(() => import("./pages/Services"));
const ServiceDetail = lazy(() => import("./pages/ServiceDetail"));
const Gallery = lazy(() => import("./pages/Gallery"));
const About = lazy(() => import("./pages/About"));
const Contact = lazy(() => import("./pages/Contact"));
const Policies = lazy(() => import("./pages/Policies"));
const Booking = lazy(() => import("./pages/Booking"));
const BookingConfirmed = lazy(() => import("./pages/BookingConfirmed"));
const ManageBooking = lazy(() => import("./pages/ManageBooking"));
const Account = lazy(() => import("./pages/account/Account"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Legal = lazy(() => import("./pages/Legal").then((m) => ({ default: m.LegalPage })));
const auth = () => import("./pages/Auth");
const Login = lazy(() => auth().then((m) => ({ default: m.Login })));
const Register = lazy(() => auth().then((m) => ({ default: m.Register })));
const ForgotPassword = lazy(() => auth().then((m) => ({ default: m.ForgotPassword })));
const ResetPassword = lazy(() => auth().then((m) => ({ default: m.ResetPassword })));
const VerifyEmail = lazy(() => auth().then((m) => ({ default: m.VerifyEmail })));
const Unsubscribe = lazy(() => auth().then((m) => ({ default: m.Unsubscribe })));

const AdminLayout = lazy(() => import("./components/admin/AdminLayout").then((m) => ({ default: m.AdminLayout })));
const Dashboard = lazy(() => import("./pages/admin/Dashboard"));
const AdminAppointments = lazy(() => import("./pages/admin/Appointments"));
const customers = () => import("./pages/admin/Customers");
const AdminCustomers = lazy(() => customers().then((m) => ({ default: m.Customers })));
const AdminCustomer = lazy(() => customers().then((m) => ({ default: m.CustomerDetailPage })));
const AdminPayments = lazy(() => import("./pages/admin/Payments"));
const AdminServices = lazy(() => import("./pages/admin/Services"));
const AdminGallery = lazy(() => import("./pages/admin/Gallery"));
const AdminAvailability = lazy(() => import("./pages/admin/Availability"));
const marketing = () => import("./pages/admin/Marketing");
const AdminPromotions = lazy(() => marketing().then((m) => ({ default: m.Promotions })));
const AdminReviews = lazy(() => marketing().then((m) => ({ default: m.Reviews })));
const AdminNewsletter = lazy(() => marketing().then((m) => ({ default: m.Newsletter })));
const AdminSettings = lazy(() => import("./pages/admin/Settings"));

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route index element={<Home />} />
            <Route path="services" element={<Services />} />
            <Route path="services/:slug" element={<ServiceDetail />} />
            <Route path="gallery" element={<Gallery />} />
            <Route path="about" element={<About />} />
            <Route path="contact" element={<Contact />} />
            <Route path="policies" element={<Policies />} />
            <Route path="privacy" element={<Legal kind="privacy" />} />
            <Route path="terms" element={<Legal kind="terms" />} />
            <Route path="booking" element={<Booking />} />
            <Route path="booking/confirmed/:reference" element={<BookingConfirmed />} />
            <Route path="booking/manage/:reference" element={<ManageBooking />} />
            <Route path="login" element={<Login />} />
            <Route path="register" element={<Register />} />
            <Route path="forgot-password" element={<ForgotPassword />} />
            <Route path="reset-password" element={<ResetPassword />} />
            <Route path="verify-email" element={<VerifyEmail />} />
            <Route path="newsletter/unsubscribe" element={<Unsubscribe />} />
            <Route path="account" element={<Account />} />
            <Route path="*" element={<NotFound />} />
          </Route>
          <Route path="admin" element={<AdminLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="appointments" element={<AdminAppointments />} />
            <Route path="customers" element={<AdminCustomers />} />
            <Route path="customers/:id" element={<AdminCustomer />} />
            <Route path="payments" element={<AdminPayments />} />
            <Route path="services" element={<AdminServices />} />
            <Route path="gallery" element={<AdminGallery />} />
            <Route path="availability" element={<AdminAvailability />} />
            <Route path="promotions" element={<AdminPromotions />} />
            <Route path="reviews" element={<AdminReviews />} />
            <Route path="newsletter" element={<AdminNewsletter />} />
            <Route path="settings" element={<AdminSettings />} />
          </Route>
        </Routes>
      </Suspense>
    </>
  );
}

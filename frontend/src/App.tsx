import { BrowserRouter, Route, Routes } from "react-router-dom";

import Layout from "./components/layout/Layout";
import Dashboard from "./pages/Dashboard";
import Rooms from "./pages/Rooms";
import RoomDetails from "./pages/RoomDetails";
import Appointments from "./pages/Appointments";
import Notifications from "./pages/Notifications";
import Equipments from "./pages/Equipments";
import UsersPage from "./pages/Users";

import { initTheme } from "@/lib/theme";
import { NotificationCenterProvider } from "@/lib/notification-center";

initTheme();

export default function App() {
  return (
    <BrowserRouter>
      <NotificationCenterProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/rooms" element={<Rooms />} />
            <Route path="/rooms/:roomId" element={<RoomDetails />} />
            <Route path="/appointments" element={<Appointments />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/equipments" element={<Equipments />} />
            <Route path="/users" element={<UsersPage />} />
          </Route>
        </Routes>
      </NotificationCenterProvider>
    </BrowserRouter>
  );
}

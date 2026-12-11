import React, { useState, useEffect } from "react";
import axios from "axios";
import { io } from "socket.io-client";
import {
  HeartPulse,
  Search,
  AlertCircle,
  Hospital,
  UserPlus,
  LogIn,
  LogOut,
  CheckCircle2,
  Droplet,
  Phone,
  MapPin,
  Activity
} from "lucide-react";

const API_URL = "http://localhost:5000/api";
const socket = io("http://localhost:5000");

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"];
const COMPONENTS = ["Whole Blood", "Platelets", "Plasma", "Red Blood Cells"];

export default function App() {
  const [activeTab, setActiveTab] = useState("availability");
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem("bc_user");
    return saved ? JSON.parse(saved) : null;
  });

  // Live Data States
  const [bloodStock, setBloodStock] = useState([]);
  const [donors, setDonors] = useState([]);
  const [requests, setRequests] = useState([]);
  const [toast, setToast] = useState(null);

  // Search Filters
  const [filterCity, setFilterCity] = useState("");
  const [filterGroup, setFilterGroup] = useState("");

  // Auth Form State
  const [isRegister, setIsRegister] = useState(false);
  const [authForm, setAuthForm] = useState({
    fullName: "",
    email: "",
    password: "",
    role: "donor",
    phone: "",
    city: "",
    age: "",
    bloodGroup: "O+",
    hospitalName: "",
    licenseNumber: ""
  });

  // Emergency Request Form State
  const [reqForm, setReqForm] = useState({
    patientName: "",
    contactNumber: "",
    bloodGroup: "O+",
    component: "Whole Blood",
    unitsRequired: 1,
    hospitalName: "",
    city: "",
    requiredDate: new Date().toISOString().split("T")[0],
    priority: "Critical"
  });

  // Hospital Stock Form State
  const [stockForm, setStockForm] = useState({
    hospitalName: "",
    city: "",
    bloodGroup: "O+",
    component: "Whole Blood",
    units: 5
  });

  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Fetch Initial Data
  const fetchAllData = async () => {
    try {
      const [stockRes, donorRes, reqRes] = await Promise.all([
        axios.get(`${API_URL}/blood`),
        axios.get(`${API_URL}/donors`),
        axios.get(`${API_URL}/requests`)
      ]);
      setBloodStock(stockRes.data.bloodStock || []);
      setDonors(donorRes.data.donors || []);
      setRequests(reqRes.data.requests || []);
    } catch (err) {
      console.error("Failed to fetch initial data:", err);
    }
  };

  useEffect(() => {
    fetchAllData();

    // Real-time Socket.IO listeners
    socket.on("stock_updated", (updatedStock) => {
      setBloodStock((prev) => {
        const exists = prev.some((item) => item.id === updatedStock.id);
        return exists
          ? prev.map((item) => (item.id === updatedStock.id ? updatedStock : item))
          : [updatedStock, ...prev];
      });
      showToast(`Live Stock Update: ${updatedStock.hospitalName} (${updatedStock.bloodGroup})`, "info");
    });

    socket.on("donor_registered", (newDonor) => {
      setDonors((prev) => [newDonor, ...prev]);
      showToast(`New Donor Registered: ${newDonor.name} (${newDonor.bloodGroup})`, "info");
    });

    socket.on("emergency_request", (newReq) => {
      setRequests((prev) => [newReq, ...prev]);
      showToast(`URGENT: ${newReq.bloodGroup} needed at ${newReq.hospitalName}, ${newReq.city}!`, "alert");
    });

    socket.on("request_status_updated", (updatedReq) => {
      setRequests((prev) =>
        prev.map((r) => (r.id === updatedReq.id ? { ...r, status: updatedReq.status } : r))
      );
    });

    return () => {
      socket.off("stock_updated");
      socket.off("donor_registered");
      socket.off("emergency_request");
      socket.off("request_status_updated");
    };
  }, []);

  // Handlers
  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    try {
      const endpoint = isRegister ? "/auth/register" : "/auth/login";
      const res = await axios.post(`${API_URL}${endpoint}`, authForm);
      localStorage.setItem("bc_token", res.data.token);
      localStorage.setItem("bc_user", JSON.stringify(res.data.user));
      setUser(res.data.user);
      showToast(res.data.message);
      setActiveTab("availability");
      fetchAllData();
    } catch (err) {
      showToast(err.response?.data?.message || "Authentication failed", "alert");
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("bc_token");
    localStorage.removeItem("bc_user");
    setUser(null);
    showToast("Logged out successfully.");
  };

  const handleEmergencySubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await axios.post(`${API_URL}/requests`, reqForm);
      showToast(`Request ${res.data.request.requestCode} broadcast live!`);
      setReqForm({ ...reqForm, patientName: "", contactNumber: "", hospitalName: "", city: "" });
      setActiveTab("requests");
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to submit request", "alert");
    }
  };

  const handleStockSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await axios.post(`${API_URL}/blood`, stockForm);
      showToast(res.data.message);
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to update stock", "alert");
    }
  };

  const handleStatusChange = async (id, status) => {
    try {
      await axios.put(`${API_URL}/requests/${id}/status`, { status });
      showToast(`Request marked as ${status}`);
    } catch (err) {
      showToast("Failed to update status", "alert");
    }
  };

  // Filtered Views
  const filteredStock = bloodStock.filter(
    (s) =>
      (!filterCity || s.city.toLowerCase().includes(filterCity.toLowerCase())) &&
      (!filterGroup || s.bloodGroup === filterGroup)
  );

  const filteredDonors = donors.filter(
    (d) =>
      (!filterCity || d.city.toLowerCase().includes(filterCity.toLowerCase())) &&
      (!filterGroup || d.bloodGroup === filterGroup)
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      {/* Live Toast Banner */}
      {toast && (
        <div
          className={`fixed top-4 right-4 z-50 px-5 py-3 rounded-xl shadow-lg text-white font-medium flex items-center gap-2 transition-all ${
            toast.type === "alert" ? "bg-red-600" : toast.type === "info" ? "bg-indigo-600" : "bg-emerald-600"
          }`}
        >
          <Activity className="w-5 h-5 animate-pulse" />
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Navbar */}
      <header className="bg-red-700 text-white shadow-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 cursor-pointer" onClick={() => setActiveTab("availability")}>
            <HeartPulse className="w-8 h-8 text-red-200" />
            <div>
              <h1 className="text-xl font-bold tracking-tight">BloodConnect</h1>
              <p className="text-xs text-red-200">Real-Time Emergency Blood & Donor Network</p>
            </div>
          </div>

          <nav className="flex flex-wrap items-center gap-2 text-sm font-medium">
            <button
              onClick={() => setActiveTab("availability")}
              className={`px-3.5 py-2 rounded-lg transition ${
                activeTab === "availability" ? "bg-white text-red-700 shadow" : "hover:bg-red-600"
              }`}
            >
              Live Blood & Donors
            </button>
            <button
              onClick={() => setActiveTab("emergency")}
              className={`px-3.5 py-2 rounded-lg flex items-center gap-1.5 transition ${
                activeTab === "emergency" ? "bg-white text-red-700 shadow" : "bg-red-800 hover:bg-red-900"
              }`}
            >
              <AlertCircle className="w-4 h-4" />
              Request Blood
            </button>
            <button
              onClick={() => setActiveTab("requests")}
              className={`px-3.5 py-2 rounded-lg transition ${
                activeTab === "requests" ? "bg-white text-red-700 shadow" : "hover:bg-red-600"
              }`}
            >
              Emergency Feed ({requests.filter((r) => r.status === "Pending").length})
            </button>
            <button
              onClick={() => setActiveTab("hospital")}
              className={`px-3.5 py-2 rounded-lg transition ${
                activeTab === "hospital" ? "bg-white text-red-700 shadow" : "hover:bg-red-600"
              }`}
            >
              Hospital Inventory
            </button>

            {user ? (
              <div className="flex items-center gap-3 ml-2 pl-3 border-l border-red-500">
                <span className="text-xs bg-red-900 px-2.5 py-1 rounded-full capitalize">
                  {user.fullName} ({user.role})
                </span>
                <button onClick={handleLogout} className="p-1.5 hover:bg-red-600 rounded-lg" title="Logout">
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => setActiveTab("auth")}
                className={`px-3.5 py-2 rounded-lg flex items-center gap-1.5 transition ${
                  activeTab === "auth" ? "bg-white text-red-700 shadow" : "hover:bg-red-600"
                }`}
              >
                <LogIn className="w-4 h-4" />
                Login / Register
              </button>
            )}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 py-8">
        {/* TAB 1: LIVE BLOOD AVAILABILITY & DONORS */}
        {activeTab === "availability" && (
          <div className="space-y-8">
            {/* Search Bar */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 flex flex-wrap gap-4 items-end">
              <div className="flex-1 min-w-[200px]">
                <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Filter by City</label>
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                  <input
                    type="text"
                    placeholder="e.g. Bengaluru, Mumbai, Delhi..."
                    value={filterCity}
                    onChange={(e) => setFilterCity(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500"
                  />
                </div>
              </div>
              <div className="w-48">
                <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Blood Group</label>
                <select
                  value={filterGroup}
                  onChange={(e) => setFilterGroup(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500"
                >
                  <option value="">All Groups</option>
                  {BLOOD_GROUPS.map((bg) => (
                    <option key={bg} value={bg}>{bg}</option>
                  ))}
                </select>
              </div>
              {(filterCity || filterGroup) && (
                <button
                  onClick={() => { setFilterCity(""); setFilterGroup(""); }}
                  className="px-4 py-2 text-sm text-slate-600 hover:text-red-600 font-medium"
                >
                  Clear Filters
                </button>
              )}
            </div>

            {/* Hospital Blood Stock Grid */}
            <section>
              <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                <Hospital className="w-5 h-5 text-red-600" />
                Live Hospital Blood Bank Inventory ({filteredStock.length})
              </h2>
              {filteredStock.length === 0 ? (
                <div className="bg-white p-8 rounded-2xl border border-dashed border-slate-300 text-center text-slate-500">
                  No blood stock records match your filter. Add stock in the <b>Hospital Inventory</b> tab!
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredStock.map((item) => (
                    <div key={item.id} className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 flex justify-between items-center">
                      <div>
                        <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-red-50 text-red-700">
                          {item.component}
                        </span>
                        <h3 className="font-bold text-slate-900 mt-1.5">{item.hospitalName}</h3>
                        <p className="text-sm text-slate-500 flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3.5 h-3.5" /> {item.city}
                        </p>
                      </div>
                      <div className="text-right">
                        <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-red-600 text-white font-extrabold text-lg shadow-sm">
                          {item.bloodGroup}
                        </div>
                        <p className="text-xs font-bold text-emerald-700 mt-1">{item.units} Units</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Available Donors Directory */}
            <section>
              <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                <Droplet className="w-5 h-5 text-red-600" />
                Available Registered Donors ({filteredDonors.length})
              </h2>
              {filteredDonors.length === 0 ? (
                <div className="bg-white p-8 rounded-2xl border border-dashed border-slate-300 text-center text-slate-500">
                  No donors found. Register as a donor in <b>Login / Register</b>!
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredDonors.map((d) => (
                    <div key={d.id} className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 flex justify-between items-center">
                      <div>
                        <h3 className="font-bold text-slate-900">{d.name}</h3>
                        <p className="text-xs text-slate-500">Age: {d.age} • {d.city}</p>
                        <span className="inline-block mt-2 text-xs font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                          Ready to Donate
                        </span>
                      </div>
                      <div className="w-12 h-12 rounded-full bg-red-100 text-red-700 font-extrabold flex items-center justify-center text-lg">
                        {d.bloodGroup}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 2: EMERGENCY REQUEST FORM */}
        {activeTab === "emergency" && (
          <div className="max-w-2xl mx-auto bg-white p-8 rounded-2xl shadow-sm border border-slate-200">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-3 bg-red-100 text-red-600 rounded-xl">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">Broadcast Emergency Blood Request</h2>
                <p className="text-sm text-slate-500">Alerts all connected hospitals and donors in real time.</p>
              </div>
            </div>

            <form onSubmit={handleEmergencySubmit} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Patient Name *</label>
                  <input
                    required
                    type="text"
                    value={reqForm.patientName}
                    onChange={(e) => setReqForm({ ...reqForm, patientName: e.target.value })}
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Contact Phone *</label>
                  <input
                    required
                    type="text"
                    value={reqForm.contactNumber}
                    onChange={(e) => setReqForm({ ...reqForm, contactNumber: e.target.value })}
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Blood Group *</label>
                  <select
                    value={reqForm.bloodGroup}
                    onChange={(e) => setReqForm({ ...reqForm, bloodGroup: e.target.value })}
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl"
                  >
                    {BLOOD_GROUPS.map((bg) => <option key={bg} value={bg}>{bg}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Component</label>
                  <select
                    value={reqForm.component}
                    onChange={(e) => setReqForm({ ...reqForm, component: e.target.value })}
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl"
                  >
                    {COMPONENTS.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Units Needed *</label>
                  <input
                    required
                    type="number"
                    min="1"
                    value={reqForm.unitsRequired}
                    onChange={(e) => setReqForm({ ...reqForm, unitsRequired: e.target.value })}
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Hospital Name *</label>
                  <input
                    required
                    type="text"
                    value={reqForm.hospitalName}
                    onChange={(e) => setReqForm({ ...reqForm, hospitalName: e.target.value })}
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">City *</label>
                  <input
                    required
                    type="text"
                    value={reqForm.city}
                    onChange={(e) => setReqForm({ ...reqForm, city: e.target.value })}
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Required Date *</label>
                  <input
                    required
                    type="date"
                    value={reqForm.requiredDate}
                    onChange={(e) => setReqForm({ ...reqForm, requiredDate: e.target.value })}
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Urgency Priority</label>
                  <select
                    value={reqForm.priority}
                    onChange={(e) => setReqForm({ ...reqForm, priority: e.target.value })}
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl"
                  >
                    <option value="Critical">Critical (Immediate)</option>
                    <option value="Urgent">Urgent (Within 24 hrs)</option>
                    <option value="Normal">Normal</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl shadow transition"
              >
                Send Live Emergency Alert
              </button>
            </form>
          </div>
        )}

        {/* TAB 3: LIVE EMERGENCY FEED */}
        {activeTab === "requests" && (
          <div className="space-y-4">
            <h2 className="text-xl font-bold text-slate-900">Live Emergency Blood Requests ({requests.length})</h2>
            {requests.length === 0 ? (
              <div className="bg-white p-8 rounded-2xl border border-dashed border-slate-300 text-center text-slate-500">
                No active emergency blood requests right now.
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {requests.map((r) => (
                  <div key={r.id} className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 space-y-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="text-xs font-mono text-slate-400">{r.requestCode}</span>
                        <h3 className="text-lg font-bold text-slate-900">{r.patientName}</h3>
                        <p className="text-sm text-slate-600">{r.hospitalName}, {r.city}</p>
                      </div>
                      <div className="text-right">
                        <span className="inline-block px-3 py-1 rounded-xl bg-red-600 text-white font-extrabold text-base">
                          {r.bloodGroup} ({r.unitsRequired}u)
                        </span>
                        <p className="text-xs font-semibold text-amber-700 mt-1">{r.priority}</p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-sm">
                      <span className="flex items-center gap-1.5 text-slate-700 font-medium">
                        <Phone className="w-4 h-4 text-red-600" /> {r.contactNumber}
                      </span>
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                            r.status === "Fulfilled"
                              ? "bg-emerald-100 text-emerald-700"
                              : r.status === "Approved"
                              ? "bg-blue-100 text-blue-700"
                              : "bg-amber-100 text-amber-700"
                          }`}
                        >
                          {r.status}
                        </span>
                        {r.status !== "Fulfilled" && (
                          <button
                            onClick={() => handleStatusChange(r.id, "Fulfilled")}
                            className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 rounded-lg flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Mark Fulfilled
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: HOSPITAL STOCK UPDATE */}
        {activeTab === "hospital" && (
          <div className="max-w-xl mx-auto bg-white p-8 rounded-2xl shadow-sm border border-slate-200">
            <h2 className="text-xl font-bold text-slate-900 mb-1">Update Hospital Blood Stock</h2>
            <p className="text-sm text-slate-500 mb-6">Updates broadcast immediately to all users searching for blood.</p>

            <form onSubmit={handleStockSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Hospital / Blood Bank Name *</label>
                <input
                  required
                  type="text"
                  placeholder="e.g. City General Blood Bank"
                  value={stockForm.hospitalName}
                  onChange={(e) => setStockForm({ ...stockForm, hospitalName: e.target.value })}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">City *</label>
                <input
                  required
                  type="text"
                  placeholder="e.g. Bengaluru"
                  value={stockForm.city}
                  onChange={(e) => setStockForm({ ...stockForm, city: e.target.value })}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-sm font-medium mb-1">Blood Group</label>
                  <select
                    value={stockForm.bloodGroup}
                    onChange={(e) => setStockForm({ ...stockForm, bloodGroup: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  >
                    {BLOOD_GROUPS.map((bg) => <option key={bg} value={bg}>{bg}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Component</label>
                  <select
                    value={stockForm.component}
                    onChange={(e) => setStockForm({ ...stockForm, component: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  >
                    {COMPONENTS.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Available Units</label>
                  <input
                    required
                    type="number"
                    min="0"
                    value={stockForm.units}
                    onChange={(e) => setStockForm({ ...stockForm, units: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl shadow transition"
              >
                Publish Live Stock Update
              </button>
            </form>
          </div>
        )}

        {/* TAB 5: LOGIN / REGISTER */}
        {activeTab === "auth" && (
          <div className="max-w-lg mx-auto bg-white p-8 rounded-2xl shadow-sm border border-slate-200">
            <div className="flex gap-2 mb-6 bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setIsRegister(false)}
                className={`flex-1 py-2 rounded-lg text-sm font-bold transition ${
                  !isRegister ? "bg-white text-red-700 shadow-sm" : "text-slate-600"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setIsRegister(true)}
                className={`flex-1 py-2 rounded-lg text-sm font-bold transition ${
                  isRegister ? "bg-white text-red-700 shadow-sm" : "text-slate-600"
                }`}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-4">
              {isRegister && (
                <>
                  <div>
                    <label className="block text-sm font-medium mb-1">Account Role</label>
                    <select
                      value={authForm.role}
                      onChange={(e) => setAuthForm({ ...authForm, role: e.target.value })}
                      className="w-full px-3.5 py-2 border border-slate-300 rounded-xl"
                    >
                      <option value="donor">Blood Donor</option>
                      <option value="hospital">Hospital / Blood Bank</option>
                      <option value="patient">Patient / Requester</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Full Name *</label>
                    <input
                      required
                      type="text"
                      value={authForm.fullName}
                      onChange={(e) => setAuthForm({ ...authForm, fullName: e.target.value })}
                      className="w-full px-3.5 py-2 border border-slate-300 rounded-xl"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-sm font-medium mb-1">Email *</label>
                <input
                  required
                  type="email"
                  value={authForm.email}
                  onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Password *</label>
                <input
                  required
                  type="password"
                  value={authForm.password}
                  onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              {isRegister && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium mb-1">Phone *</label>
                      <input
                        required
                        type="text"
                        value={authForm.phone}
                        onChange={(e) => setAuthForm({ ...authForm, phone: e.target.value })}
                        className="w-full px-3.5 py-2 border border-slate-300 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">City *</label>
                      <input
                        required
                        type="text"
                        value={authForm.city}
                        onChange={(e) => setAuthForm({ ...authForm, city: e.target.value })}
                        className="w-full px-3.5 py-2 border border-slate-300 rounded-xl"
                      />
                    </div>
                  </div>

                  {authForm.role === "donor" && (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm font-medium mb-1">Age (18+) *</label>
                        <input
                          required
                          type="number"
                          min="18"
                          value={authForm.age}
                          onChange={(e) => setAuthForm({ ...authForm, age: e.target.value })}
                          className="w-full px-3.5 py-2 border border-slate-300 rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-1">Blood Group *</label>
                        <select
                          value={authForm.bloodGroup}
                          onChange={(e) => setAuthForm({ ...authForm, bloodGroup: e.target.value })}
                          className="w-full px-3.5 py-2 border border-slate-300 rounded-xl"
                        >
                          {BLOOD_GROUPS.map((bg) => <option key={bg} value={bg}>{bg}</option>)}
                        </select>
                      </div>
                    </div>
                  )}

                  {authForm.role === "hospital" && (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm font-medium mb-1">Hospital Name *</label>
                        <input
                          required
                          type="text"
                          value={authForm.hospitalName}
                          onChange={(e) => setAuthForm({ ...authForm, hospitalName: e.target.value })}
                          className="w-full px-3.5 py-2 border border-slate-300 rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-1">License Number *</label>
                        <input
                          required
                          type="text"
                          value={authForm.licenseNumber}
                          onChange={(e) => setAuthForm({ ...authForm, licenseNumber: e.target.value })}
                          className="w-full px-3.5 py-2 border border-slate-300 rounded-xl"
                        />
                      </div>
                    </div>
                  )}
                </>
              )}

              <button
                type="submit"
                className="w-full py-3 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl shadow flex items-center justify-center gap-2 transition"
              >
                <UserPlus className="w-4 h-4" />
                {isRegister ? "Register Now" : "Sign In"}
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
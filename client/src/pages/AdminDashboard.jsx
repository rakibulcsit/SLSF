import React, { useState, useEffect } from "react";
import "./AdminDashboard.css";

function AdminDashboard({ onNavigate }) {
  const [activeTab, setActiveTab] = useState("overview"); // 'overview' | 'providers' | 'users' | 'bookings'
  const [loading, setLoading] = useState(true);
  const [alertMsg, setAlertMsg] = useState({ type: "", text: "" });

  const [stats, setStats] = useState({
    totalUsers: 0,
    totalCustomers: 0,
    totalProviders: 0,
    totalBookings: 0,
    pendingBookings: 0,
    completedBookings: 0,
    pendingVerifications: 0,
    totalRevenue: 0,
    totalComplaints: 0,
    pendingComplaints: 0,
  });

  const [users, setUsers] = useState([]);
  const [providers, setProviders] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [categories, setCategories] = useState([]);
  const [categoryForm, setCategoryForm] = useState({ name: "", icon: "🛠️", description: "" });
  const [editingCategory, setEditingCategory] = useState(null);
  const [savingCategory, setSavingCategory] = useState(false);
  const [complaintFilter, setComplaintFilter] = useState("all");
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [adminResponseText, setAdminResponseText] = useState("");
  const [newComplaintStatus, setNewComplaintStatus] = useState("in_progress");
  const [updatingComplaint, setUpdatingComplaint] = useState(false);
  const [adminUser, setAdminUser] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);

  const getAuthHeader = () => {
    const token = localStorage.getItem("slsf_token");
    return {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    };
  };

  const fetchNotifications = async () => {
    try {
      const token = localStorage.getItem("slsf_token");
      if (!token) return;
      const res = await fetch("http://localhost:5000/api/notifications", { headers: getAuthHeader() });
      const data = await res.json();
      if (res.ok) {
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch (err) {
      console.log("Error fetching notifications:", err.message);
    }
  };

  const handleMarkNotificationRead = async (notificationId) => {
    await fetch(`http://localhost:5000/api/notifications/${notificationId}/read`, {
      method: "PUT",
      headers: getAuthHeader(),
    });
    await fetchNotifications();
  };

  const handleMarkAllNotificationsRead = async () => {
    await fetch("http://localhost:5000/api/notifications/read-all", {
      method: "PUT",
      headers: getAuthHeader(),
    });
    await fetchNotifications();
  };

  const fetchAdminData = async () => {
    setLoading(true);
    setAlertMsg({ type: "", text: "" });

    try {
      const headers = getAuthHeader();

      // Fetch stats, users, providers, bookings, complaints, and categories concurrently
      const [resStats, resUsers, resProviders, resBookings, resComplaints, resCategories] = await Promise.all([
        fetch("http://localhost:5000/api/admin/stats", { headers }),
        fetch("http://localhost:5000/api/admin/users", { headers }),
        fetch("http://localhost:5000/api/admin/providers", { headers }),
        fetch("http://localhost:5000/api/admin/bookings", { headers }),
        fetch("http://localhost:5000/api/admin/complaints", { headers }),
        fetch("http://localhost:5000/api/admin/categories", { headers }),
      ]);

      if (resStats.ok) {
        const dataStats = await resStats.json();
        setStats(dataStats);
      }

      if (resUsers.ok) {
        const dataUsers = await resUsers.json();
        setUsers(dataUsers.users || []);
      }

      if (resProviders.ok) {
        const dataProviders = await resProviders.json();
        setProviders(dataProviders.providers || []);
      }

      if (resBookings.ok) {
        const dataBookings = await resBookings.json();
        setBookings(dataBookings.bookings || []);
      }

      if (resComplaints.ok) {
        const dataComplaints = await resComplaints.json();
        setComplaints(dataComplaints.complaints || []);
      }

      if (resCategories.ok) {
        const dataCategories = await resCategories.json();
        setCategories(dataCategories.categories || []);
      }
    } catch (err) {
      setAlertMsg({ type: "error", text: err.message || "Failed to load admin data" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Check if user is logged in as admin
    const storedUser = localStorage.getItem("slsf_user");
    const token = localStorage.getItem("slsf_token");

    if (!token || !storedUser) {
      if (onNavigate) onNavigate("/login");
      else window.location.href = "/login";
      return;
    }

    try {
      const parsed = JSON.parse(storedUser);
      if (parsed.role !== "admin") {
        alert("Access Denied: Administrator account required.");
        if (onNavigate) onNavigate("/login");
        else window.location.href = "/login";
        return;
      }
      setAdminUser(parsed);
    } catch {
      if (onNavigate) onNavigate("/login");
      return;
    }

    fetchAdminData();
    fetchNotifications();
    const notificationInterval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(notificationInterval);
  }, []);

  // 1. Verify or Reject Provider
  const handleVerifyProvider = async (profileId, status) => {
    try {
      const res = await fetch(`http://localhost:5000/api/admin/providers/${profileId}/verify`, {
        method: "PUT",
        headers: getAuthHeader(),
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to update verification status");

      setProviders((prev) =>
        prev.map((p) => (p._id === profileId ? { ...p, verificationStatus: status } : p))
      );
      setStats((prev) => ({
        ...prev,
        pendingVerifications: status === "pending" ? prev.pendingVerifications + 1 : Math.max(0, prev.pendingVerifications - 1),
      }));

      setAlertMsg({ type: "success", text: `Provider has been successfully marked as ${status.toUpperCase()}!` });
      setTimeout(() => setAlertMsg({ type: "", text: "" }), 3000);
    } catch (err) {
      setAlertMsg({ type: "error", text: err.message });
    }
  };

  // 2. Block / Unblock User Account
  const handleToggleBlockUser = async (userId) => {
    try {
      const res = await fetch(`http://localhost:5000/api/admin/users/${userId}/toggle-block`, {
        method: "PUT",
        headers: getAuthHeader(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to update user account status");

      setUsers((prev) =>
        prev.map((u) => (u._id === userId ? { ...u, isBlocked: !u.isBlocked } : u))
      );

      setAlertMsg({ type: "success", text: data.message });
      setTimeout(() => setAlertMsg({ type: "", text: "" }), 3000);
    } catch (err) {
      setAlertMsg({ type: "error", text: err.message });
    }
  };

  // 3. Delete User
  const handleDeleteUser = async (userId) => {
    if (!window.confirm("Are you sure you want to delete this user permanently?")) return;

    try {
      const res = await fetch(`http://localhost:5000/api/admin/users/${userId}`, {
        method: "DELETE",
        headers: getAuthHeader(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to delete user");

      setUsers((prev) => prev.filter((u) => u._id !== userId));
      setProviders((prev) => prev.filter((p) => p.user?._id !== userId));
      setAlertMsg({ type: "success", text: "User removed successfully" });
      setTimeout(() => setAlertMsg({ type: "", text: "" }), 3000);
    } catch (err) {
      setAlertMsg({ type: "error", text: err.message });
    }
  };

  // 4. Open Complaint Modal
  const handleOpenComplaintModal = (complaint) => {
    setSelectedComplaint(complaint);
    setAdminResponseText(complaint.adminResponse || "");
    setNewComplaintStatus(complaint.status || "in_progress");
  };

  // 5. Update Complaint Status & Response (SRS Feature 17)
  const handleSaveComplaintStatus = async (e) => {
    e.preventDefault();
    if (!selectedComplaint) return;

    setUpdatingComplaint(true);
    try {
      const res = await fetch(`http://localhost:5000/api/admin/complaints/${selectedComplaint._id}`, {
        method: "PUT",
        headers: getAuthHeader(),
        body: JSON.stringify({
          status: newComplaintStatus,
          adminResponse: adminResponseText,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to update complaint");

      setComplaints((prev) =>
        prev.map((c) => (c._id === selectedComplaint._id ? data.complaint : c))
      );

      // Adjust pending count in stats
      setStats((prev) => ({
        ...prev,
        pendingComplaints:
          selectedComplaint.status === "pending" && newComplaintStatus !== "pending"
            ? Math.max(0, (prev.pendingComplaints || 0) - 1)
            : prev.pendingComplaints,
      }));

      setSelectedComplaint(null);
      setAlertMsg({ type: "success", text: data.message });
      setTimeout(() => setAlertMsg({ type: "", text: "" }), 3000);
    } catch (err) {
      setAlertMsg({ type: "error", text: err.message });
    } finally {
      setUpdatingComplaint(false);
    }
  };

  // 6. Delete Complaint
  const handleDeleteComplaint = async (complaintId) => {
    if (!window.confirm("Are you sure you want to delete this complaint record permanently?")) return;

    try {
      const res = await fetch(`http://localhost:5000/api/admin/complaints/${complaintId}`, {
        method: "DELETE",
        headers: getAuthHeader(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to delete complaint");

      setComplaints((prev) => prev.filter((c) => c._id !== complaintId));
      setAlertMsg({ type: "success", text: "Complaint deleted successfully." });
      setTimeout(() => setAlertMsg({ type: "", text: "" }), 3000);
    } catch (err) {
      setAlertMsg({ type: "error", text: err.message });
    }
  };

  // 7. Create or Update Service Category (SRS Feature 18)
  const handleSaveCategory = async (e) => {
    e.preventDefault();
    if (!categoryForm.name.trim()) {
      setAlertMsg({ type: "error", text: "Category name is required." });
      return;
    }

    setSavingCategory(true);
    try {
      const url = editingCategory
        ? `http://localhost:5000/api/admin/categories/${editingCategory._id}`
        : "http://localhost:5000/api/admin/categories";
      const method = editingCategory ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: getAuthHeader(),
        body: JSON.stringify(categoryForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to save category");

      if (editingCategory) {
        setCategories((prev) =>
          prev.map((c) => (c._id === editingCategory._id ? data.category : c))
        );
      } else {
        setCategories((prev) => [...prev, data.category].sort((a, b) => a.name.localeCompare(b.name)));
      }

      setCategoryForm({ name: "", icon: "🛠️", description: "" });
      setEditingCategory(null);
      setAlertMsg({ type: "success", text: data.message });
      setTimeout(() => setAlertMsg({ type: "", text: "" }), 3000);
    } catch (err) {
      setAlertMsg({ type: "error", text: err.message });
    } finally {
      setSavingCategory(false);
    }
  };

  const handleToggleCategoryActive = async (category) => {
    try {
      const res = await fetch(`http://localhost:5000/api/admin/categories/${category._id}`, {
        method: "PUT",
        headers: getAuthHeader(),
        body: JSON.stringify({ isActive: !category.isActive }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to update category status");

      setCategories((prev) => prev.map((c) => (c._id === category._id ? data.category : c)));
      setAlertMsg({
        type: "success",
        text: `Category "${category.name}" is now ${data.category.isActive ? "Active" : "Hidden"}.`,
      });
      setTimeout(() => setAlertMsg({ type: "", text: "" }), 3000);
    } catch (err) {
      setAlertMsg({ type: "error", text: err.message });
    }
  };

  const handleDeleteCategory = async (categoryId) => {
    if (!window.confirm("Are you sure you want to delete this service category?")) return;

    try {
      const res = await fetch(`http://localhost:5000/api/admin/categories/${categoryId}`, {
        method: "DELETE",
        headers: getAuthHeader(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to delete category");

      setCategories((prev) => prev.filter((c) => c._id !== categoryId));
      if (editingCategory?._id === categoryId) {
        setEditingCategory(null);
        setCategoryForm({ name: "", icon: "🛠️", description: "" });
      }
      setAlertMsg({ type: "success", text: data.message });
      setTimeout(() => setAlertMsg({ type: "", text: "" }), 3000);
    } catch (err) {
      setAlertMsg({ type: "error", text: err.message });
    }
  };

  // Handle Logout
  const handleLogout = () => {
    localStorage.removeItem("slsf_token");
    localStorage.removeItem("slsf_user");
    if (onNavigate) onNavigate("/login");
    else window.location.href = "/login";
  };

  return (
    <div className="ad-container">
      {/* Top Navbar */}
      <header className="ad-navbar">
        <div className="ad-brand" onClick={() => onNavigate && onNavigate("/")}>
          <div className="ad-brand-icon">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="white"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
          </div>
          <div className="ad-brand-title">
            Smart Local <span>Service Finder</span>
            <span className="ad-badge-admin">Admin Portal</span>
          </div>
        </div>

        <div className="ad-nav-controls">
          <div style={{ position: "relative" }}>
            <button
              onClick={() => setShowNotifications((visible) => !visible)}
              aria-label="Notifications"
              style={{ position: "relative", width: "42px", height: "42px", borderRadius: "50%", border: "1px solid rgba(148,163,184,.25)", background: "rgba(30,41,59,.8)", color: "#f8fafc", cursor: "pointer", fontSize: "1.1rem" }}
            >
              🔔
              {unreadCount > 0 && (
                <span style={{ position: "absolute", top: "-5px", right: "-5px", minWidth: "18px", height: "18px", padding: "0 4px", borderRadius: "9px", background: "#ef4444", color: "white", fontSize: "11px", lineHeight: "18px", fontWeight: "700" }}>
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </button>
            {showNotifications && (
              <div style={{ position: "absolute", right: 0, top: "50px", width: "340px", maxHeight: "420px", overflowY: "auto", borderRadius: "12px", border: "1px solid rgba(148,163,184,.2)", background: "#1e293b", boxShadow: "0 18px 40px rgba(0,0,0,.35)", zIndex: 200 }}>
                <div style={{ display: "flex", justifyContent: "space-between", padding: "12px 14px", borderBottom: "1px solid rgba(148,163,184,.15)" }}>
                  <strong>Notifications</strong>
                  {unreadCount > 0 && <button onClick={handleMarkAllNotificationsRead} style={{ border: 0, background: "none", color: "#60a5fa", cursor: "pointer" }}>Mark all read</button>}
                </div>
                {notifications.length === 0 ? (
                  <div style={{ padding: "24px", textAlign: "center", color: "#94a3b8" }}>No notifications yet</div>
                ) : notifications.map((item) => (
                  <button key={item._id} onClick={() => handleMarkNotificationRead(item._id)} style={{ display: "block", width: "100%", textAlign: "left", padding: "12px 14px", border: 0, borderBottom: "1px solid rgba(148,163,184,.1)", background: item.isRead ? "transparent" : "rgba(37,99,235,.14)", color: "#f8fafc", cursor: "pointer" }}>
                    <strong style={{ display: "block", marginBottom: "4px" }}>{item.title}</strong>
                    <span style={{ color: "#cbd5e1", fontSize: "13px" }}>{item.message}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="ad-user-profile">
            <div className="ad-avatar">A</div>
            <div>
              <div style={{ fontWeight: "700", fontSize: "0.9rem" }}>
                {adminUser?.fullName || "System Admin"}
              </div>
              <div style={{ fontSize: "0.75rem", color: "var(--ad-text-muted)" }}>
                Administrator
              </div>
            </div>
          </div>
          <button className="ad-btn-logout" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="ad-main">
        {/* Banner */}
        <div className="ad-header-banner">
          <div>
            <h1>Admin Control Panel 🛡️</h1>
            <p>Manage users, verify service providers, and monitor platform operations.</p>
          </div>
        </div>

        {/* Global Alert Notification */}
        {alertMsg.text && (
          <div className={`ad-alert ${alertMsg.type}`}>
            {alertMsg.type === "error" ? "⚠️ " : "✅ "}
            {alertMsg.text}
          </div>
        )}

        {/* Stats Grid Overview */}
        <div className="ad-stats-grid">
          <div className="ad-stat-card">
            <div className="ad-stat-icon blue">👥</div>
            <div className="ad-stat-info">
              <h4>Total Users</h4>
              <div className="ad-stat-value">{stats.totalUsers}</div>
            </div>
          </div>

          <div className="ad-stat-card">
            <div className="ad-stat-icon purple">🛠️</div>
            <div className="ad-stat-info">
              <h4>Total Providers</h4>
              <div className="ad-stat-value">{stats.totalProviders}</div>
            </div>
          </div>

          <div className="ad-stat-card">
            <div className="ad-stat-icon yellow">⏳</div>
            <div className="ad-stat-info">
              <h4>Pending Verifications</h4>
              <div className="ad-stat-value">{stats.pendingVerifications}</div>
            </div>
          </div>

          <div className="ad-stat-card">
            <div className="ad-stat-icon green">💰</div>
            <div className="ad-stat-info">
              <h4>Platform Revenue</h4>
              <div className="ad-stat-value">৳{stats.totalRevenue.toLocaleString()}</div>
            </div>
          </div>

          <div className="ad-stat-card">
            <div className="ad-stat-icon red">🛡️</div>
            <div className="ad-stat-info">
              <h4>Pending Complaints</h4>
              <div className="ad-stat-value">{stats.pendingComplaints || 0}</div>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="ad-tabs">
          <button
            className={`ad-tab-btn ${activeTab === "overview" ? "active" : ""}`}
            onClick={() => setActiveTab("overview")}
          >
            📊 System Overview
          </button>
          <button
            className={`ad-tab-btn ${activeTab === "providers" ? "active" : ""}`}
            onClick={() => setActiveTab("providers")}
          >
            🛡️ Provider Verification ({providers.length})
          </button>
          <button
            className={`ad-tab-btn ${activeTab === "users" ? "active" : ""}`}
            onClick={() => setActiveTab("users")}
          >
            👥 User Management ({users.length})
          </button>
          <button
            className={`ad-tab-btn ${activeTab === "bookings" ? "active" : ""}`}
            onClick={() => setActiveTab("bookings")}
          >
            📋 All Platform Bookings ({bookings.length})
          </button>
          <button
            className={`ad-tab-btn ${activeTab === "complaints" ? "active" : ""}`}
            onClick={() => setActiveTab("complaints")}
          >
            🛡️ Complaints & Support ({complaints.length})
          </button>
          <button
            className={`ad-tab-btn ${activeTab === "categories" ? "active" : ""}`}
            onClick={() => setActiveTab("categories")}
          >
            🗂️ Service Categories ({categories.length})
          </button>
        </div>

        {/* Loading Spinner */}
        {loading ? (
          <div className="ad-empty-state">
            <div style={{ fontSize: "2rem", marginBottom: "10px" }}>🔄</div>
            <h3>Loading administrator dashboard data...</h3>
          </div>
        ) : (
          <>
            {/* TAB 1: OVERVIEW */}
            {activeTab === "overview" && (
              <div className="ad-section-card">
                <div className="ad-section-header">
                  <h3>Recent Platform Bookings</h3>
                  <button className="ad-tab-btn active" onClick={() => setActiveTab("bookings")}>
                    View All →
                  </button>
                </div>

                {bookings.length === 0 ? (
                  <div className="ad-empty-state">
                    <h3>No bookings recorded yet on the platform</h3>
                  </div>
                ) : (
                  <div className="ad-table-container">
                    <table className="ad-table">
                      <thead>
                        <tr>
                          <th>Service</th>
                          <th>Customer</th>
                          <th>Service Date</th>
                          <th>Price</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bookings.slice(0, 5).map((b) => (
                          <tr key={b._id}>
                            <td><strong>{b.serviceTitle}</strong></td>
                            <td>{b.customerName} ({b.customerPhone})</td>
                            <td>{b.bookingDate}</td>
                            <td style={{ color: "#34d399", fontWeight: "700" }}>৳{b.price}</td>
                            <td>
                              <span className={`ad-badge ${b.status}`}>{b.status}</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: PROVIDER VERIFICATION */}
            {activeTab === "providers" && (
              <div className="ad-section-card">
                <div className="ad-section-header">
                  <div>
                    <h3>Service Provider Verification & Approval</h3>
                    <p style={{ margin: "4px 0 0 0", color: "var(--ad-text-muted)", fontSize: "0.85rem" }}>
                      Review provider documents/experience and approve or reject their listing on the platform.
                    </p>
                  </div>
                </div>

                {providers.length === 0 ? (
                  <div className="ad-empty-state">
                    <h3>No service providers registered yet</h3>
                  </div>
                ) : (
                  <div className="ad-table-container">
                    <table className="ad-table">
                      <thead>
                        <tr>
                          <th>Provider Name</th>
                          <th>Category</th>
                          <th>Location</th>
                          <th>Hourly Rate</th>
                          <th>Experience</th>
                          <th>Verification Status</th>
                          <th>Admin Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {providers.map((p) => (
                          <tr key={p._id}>
                            <td>
                              <strong>{p.user?.fullName || "Provider"}</strong>
                              <div style={{ fontSize: "0.78rem", color: "var(--ad-text-muted)" }}>
                                {p.user?.email || "No email"} | {p.user?.phone || "No phone"}
                              </div>
                            </td>
                            <td>{p.serviceCategory}</td>
                            <td>{p.location}</td>
                            <td>৳{p.hourlyRate}/hr</td>
                            <td>{p.experienceYears} Years</td>
                            <td>
                              <span className={`ad-badge ${p.verificationStatus || "pending"}`}>
                                {p.verificationStatus || "pending"}
                              </span>
                            </td>
                            <td>
                              {p.verificationStatus !== "verified" && (
                                <button
                                  className="ad-btn-action ad-btn-approve"
                                  onClick={() => handleVerifyProvider(p._id, "verified")}
                                  title="Approve this provider to take jobs"
                                >
                                  ✓ Approve
                                </button>
                              )}
                              {p.verificationStatus !== "rejected" && (
                                <button
                                  className="ad-btn-action ad-btn-reject"
                                  onClick={() => handleVerifyProvider(p._id, "rejected")}
                                  title="Reject this provider"
                                >
                                  ✕ Reject
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: USER & ACCOUNT MANAGEMENT */}
            {activeTab === "users" && (
              <div className="ad-section-card">
                <div className="ad-section-header">
                  <div>
                    <h3>User & Account Management</h3>
                    <p style={{ margin: "4px 0 0 0", color: "var(--ad-text-muted)", fontSize: "0.85rem" }}>
                      Monitor registered users, suspend violators, or remove spam accounts.
                    </p>
                  </div>
                </div>

                <div className="ad-table-container">
                  <table className="ad-table">
                    <thead>
                      <tr>
                        <th>User Name</th>
                        <th>Email</th>
                        <th>Phone</th>
                        <th>Role</th>
                        <th>Account Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.map((u) => (
                        <tr key={u._id}>
                          <td><strong>{u.fullName}</strong></td>
                          <td>{u.email}</td>
                          <td>{u.phone}</td>
                          <td>
                            <span className={`ad-badge ${u.role}`}>{u.role}</span>
                          </td>
                          <td>
                            <span className={`ad-badge ${u.isBlocked ? "blocked" : "active"}`}>
                              {u.isBlocked ? "Suspended / Blocked" : "Active"}
                            </span>
                          </td>
                          <td>
                            {u.role !== "admin" && (
                              <>
                                <button
                                  className={`ad-btn-action ${u.isBlocked ? "ad-btn-unblock" : "ad-btn-block"}`}
                                  onClick={() => handleToggleBlockUser(u._id)}
                                >
                                  {u.isBlocked ? "Unblock" : "Block"}
                                </button>
                                <button
                                  className="ad-btn-action ad-btn-delete"
                                  onClick={() => handleDeleteUser(u._id)}
                                >
                                  Delete
                                </button>
                              </>
                            )}
                            {u.role === "admin" && (
                              <span style={{ fontSize: "0.8rem", color: "var(--ad-text-muted)" }}>
                                Protected Admin
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 4: ALL BOOKINGS */}
            {activeTab === "bookings" && (
              <div className="ad-section-card">
                <div className="ad-section-header">
                  <h3>All Platform Bookings</h3>
                </div>

                {bookings.length === 0 ? (
                  <div className="ad-empty-state">
                    <h3>No bookings found</h3>
                  </div>
                ) : (
                  <div className="ad-table-container">
                    <table className="ad-table">
                      <thead>
                        <tr>
                          <th>Service Title</th>
                          <th>Customer</th>
                          <th>Address</th>
                          <th>Date</th>
                          <th>Price</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bookings.map((b) => (
                          <tr key={b._id}>
                            <td><strong>{b.serviceTitle}</strong></td>
                            <td>{b.customerName} ({b.customerPhone})</td>
                            <td>{b.customerAddress}</td>
                            <td>{b.bookingDate}</td>
                            <td style={{ color: "#34d399", fontWeight: "700" }}>৳{b.price}</td>
                            <td>
                              <span className={`ad-badge ${b.status}`}>{b.status}</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* TAB 5: COMPLAINTS & SUPPORT (SRS FEATURE 17) */}
            {activeTab === "complaints" && (
              <div className="ad-section-card">
                <div className="ad-section-header">
                  <div>
                    <h3>Complaints & Support Tickets (SRS Feature 17)</h3>
                    <p style={{ margin: "4px 0 0 0", color: "var(--ad-text-muted)", fontSize: "0.85rem" }}>
                      Review reported problems from customers and providers, provide administrative resolutions, and update ticket statuses.
                    </p>
                  </div>
                </div>

                {/* Filter Pills */}
                <div className="ad-filter-pills">
                  {["all", "pending", "in_progress", "resolved", "rejected"].map((st) => (
                    <button
                      key={st}
                      className={`ad-filter-pill ${complaintFilter === st ? "active" : ""}`}
                      onClick={() => setComplaintFilter(st)}
                    >
                      {st === "all" && `All (${complaints.length})`}
                      {st === "pending" && `⏳ Pending (${complaints.filter((c) => c.status === "pending").length})`}
                      {st === "in_progress" && `🔄 In Progress (${complaints.filter((c) => c.status === "in_progress").length})`}
                      {st === "resolved" && `✅ Resolved (${complaints.filter((c) => c.status === "resolved").length})`}
                      {st === "rejected" && `❌ Rejected (${complaints.filter((c) => c.status === "rejected").length})`}
                    </button>
                  ))}
                </div>

                {complaints.filter((c) => complaintFilter === "all" || c.status === complaintFilter).length === 0 ? (
                  <div className="ad-empty-state">
                    <h3>No complaints found in this category</h3>
                  </div>
                ) : (
                  <div className="ad-table-container">
                    <table className="ad-table">
                      <thead>
                        <tr>
                          <th>Complainant</th>
                          <th>Category</th>
                          <th>Description</th>
                          <th>Related Service</th>
                          <th>Status</th>
                          <th>Admin Response</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {complaints
                          .filter((c) => complaintFilter === "all" || c.status === complaintFilter)
                          .map((c) => (
                            <tr key={c._id}>
                              <td>
                                <div><strong>{c.user?.fullName || "Unknown User"}</strong></div>
                                <div style={{ fontSize: "0.75rem", color: "var(--ad-text-muted)" }}>
                                  {c.user?.phone || c.user?.email} ({c.user?.role || "customer"})
                                </div>
                              </td>
                              <td>
                                <span style={{ fontSize: "0.85rem", color: "#60a5fa", fontWeight: "600" }}>
                                  {c.complaintType}
                                </span>
                              </td>
                              <td style={{ maxWidth: "250px" }}>
                                <div style={{ fontSize: "0.85rem", color: "#e2e8f0" }}>
                                  "{c.description}"
                                </div>
                                <div style={{ fontSize: "0.75rem", color: "var(--ad-text-muted)", marginTop: "4px" }}>
                                  {new Date(c.createdAt).toLocaleDateString()}
                                </div>
                              </td>
                              <td>
                                {c.relatedBooking ? (
                                  <div style={{ fontSize: "0.82rem" }}>
                                    <strong>{c.relatedBooking.serviceTitle}</strong>
                                    <div style={{ color: "var(--ad-text-muted)" }}>৳{c.relatedBooking.price} ({c.relatedBooking.status})</div>
                                  </div>
                                ) : (
                                  <span style={{ color: "var(--ad-text-muted)", fontSize: "0.8rem" }}>General</span>
                                )}
                              </td>
                              <td>
                                <span className={`ad-badge ${c.status}`}>
                                  {c.status}
                                </span>
                              </td>
                              <td style={{ maxWidth: "200px" }}>
                                {c.adminResponse ? (
                                  <div style={{ fontSize: "0.8rem", color: "#34d399" }}>
                                    ✓ {c.adminResponse}
                                  </div>
                                ) : (
                                  <span style={{ color: "var(--ad-text-muted)", fontSize: "0.78rem" }}>
                                    No response yet
                                  </span>
                                )}
                              </td>
                              <td>
                                <div style={{ display: "flex", gap: "6px" }}>
                                  <button
                                    className="ad-btn-respond"
                                    onClick={() => handleOpenComplaintModal(c)}
                                  >
                                    Respond
                                  </button>
                                  <button
                                    className="ad-btn-delete"
                                    onClick={() => handleDeleteComplaint(c._id)}
                                  >
                                    Delete
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* TAB 6: SERVICE CATEGORY MANAGEMENT (SRS FEATURE 18) */}
            {activeTab === "categories" && (
              <div className="ad-section-card">
                <div className="ad-section-header">
                  <div>
                    <h3>Service Category Management (SRS Feature 18)</h3>
                    <p style={{ margin: "4px 0 0 0", color: "var(--ad-text-muted)", fontSize: "0.85rem" }}>
                      Add, edit, activate/hide, or remove service categories stored in MongoDB. Active categories appear dynamically across the platform.
                    </p>
                  </div>
                </div>

                {/* Add / Edit Category Form */}
                <form onSubmit={handleSaveCategory} className="ad-cat-form">
                  <div className="ad-modal-field">
                    <label>Icon (Emoji)</label>
                    <input
                      type="text"
                      maxLength="4"
                      placeholder="🛠️"
                      value={categoryForm.icon}
                      onChange={(e) => setCategoryForm({ ...categoryForm, icon: e.target.value })}
                    />
                  </div>

                  <div className="ad-modal-field">
                    <label>Category Name *</label>
                    <input
                      type="text"
                      placeholder="e.g. Plumbing, Pest Control"
                      value={categoryForm.name}
                      onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })}
                      required
                    />
                  </div>

                  <div className="ad-modal-field">
                    <label>Description</label>
                    <input
                      type="text"
                      placeholder="Short description of this service category..."
                      value={categoryForm.description}
                      onChange={(e) => setCategoryForm({ ...categoryForm, description: e.target.value })}
                    />
                  </div>

                  <div style={{ display: "flex", gap: "8px" }}>
                    <button type="submit" className="ad-btn-save" disabled={savingCategory}>
                      {savingCategory
                        ? "Saving..."
                        : editingCategory
                        ? "💾 Update"
                        : "➕ Add Category"}
                    </button>
                    {editingCategory && (
                      <button
                        type="button"
                        className="ad-btn-cancel"
                        onClick={() => {
                          setEditingCategory(null);
                          setCategoryForm({ name: "", icon: "🛠️", description: "" });
                        }}
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </form>

                {categories.length === 0 ? (
                  <div className="ad-empty-state">
                    <h3>No service categories found in MongoDB</h3>
                  </div>
                ) : (
                  <div className="ad-table-container">
                    <table className="ad-table">
                      <thead>
                        <tr>
                          <th>Icon</th>
                          <th>Category Name</th>
                          <th>Description</th>
                          <th>Status</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {categories.map((cat) => (
                          <tr key={cat._id}>
                            <td style={{ fontSize: "1.4rem" }}>{cat.icon || "🛠️"}</td>
                            <td><strong>{cat.name}</strong></td>
                            <td style={{ color: "var(--ad-text-muted)", fontSize: "0.85rem" }}>
                              {cat.description || "—"}
                            </td>
                            <td>
                              <span className={`ad-badge ${cat.isActive ? "verified" : "rejected"}`}>
                                {cat.isActive ? "Active" : "Hidden"}
                              </span>
                            </td>
                            <td>
                              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                                <button
                                  type="button"
                                  className="ad-btn-respond"
                                  onClick={() => {
                                    setEditingCategory(cat);
                                    setCategoryForm({
                                      name: cat.name,
                                      icon: cat.icon || "🛠️",
                                      description: cat.description || "",
                                    });
                                  }}
                                >
                                  ✏️ Edit
                                </button>
                                <button
                                  type="button"
                                  className={`ad-btn-action ${cat.isActive ? "ad-btn-reject" : "ad-btn-approve"}`}
                                  onClick={() => handleToggleCategoryActive(cat)}
                                >
                                  {cat.isActive ? "Hide" : "Activate"}
                                </button>
                                <button
                                  type="button"
                                  className="ad-btn-delete"
                                  onClick={() => handleDeleteCategory(cat._id)}
                                >
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </main>

      {/* ADMIN COMPLAINT REVIEW & RESPONSE MODAL */}
      {selectedComplaint && (
        <div className="ad-modal-overlay">
          <div className="ad-modal">
            <div className="ad-modal-header">
              <h3>Review Complaint & Provide Resolution</h3>
              <button className="ad-modal-close" onClick={() => setSelectedComplaint(null)}>
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveComplaintStatus} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div style={{ fontSize: "0.85rem", color: "var(--ad-text-muted)" }}>
                From: <strong style={{ color: "white" }}>{selectedComplaint.user?.fullName}</strong> ({selectedComplaint.user?.email} / {selectedComplaint.user?.phone})
              </div>

              <div style={{ fontSize: "0.85rem", color: "var(--ad-text-muted)" }}>
                Category: <strong style={{ color: "#60a5fa" }}>{selectedComplaint.complaintType}</strong>
              </div>

              <div className="ad-modal-field">
                <label>Complaint Details / Issue Description</label>
                <div className="ad-complaint-preview">
                  "{selectedComplaint.description}"
                </div>
              </div>

              <div className="ad-modal-field">
                <label>Update Ticket Status</label>
                <select
                  value={newComplaintStatus}
                  onChange={(e) => setNewComplaintStatus(e.target.value)}
                >
                  <option value="pending">⏳ Pending Review</option>
                  <option value="in_progress">🔄 In Progress (Investigating)</option>
                  <option value="resolved">✅ Resolved (Action Taken / Solved)</option>
                  <option value="rejected">❌ Rejected (Invalid / Dismissed)</option>
                </select>
              </div>

              <div className="ad-modal-field">
                <label>Administrator Response / Resolution Note (Visible to User)</label>
                <textarea
                  rows="4"
                  placeholder="Explain what steps were taken or what action was resolved..."
                  value={adminResponseText}
                  onChange={(e) => setAdminResponseText(e.target.value)}
                ></textarea>
              </div>

              <div className="ad-modal-actions">
                <button
                  type="button"
                  className="ad-btn-cancel"
                  onClick={() => setSelectedComplaint(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="ad-btn-save"
                  disabled={updatingComplaint}
                >
                  {updatingComplaint ? "Saving..." : "Save Resolution"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminDashboard;

import React, { useState, useEffect } from "react";
import "./CustomerDashboard.css";

function CustomerDashboard({ onNavigate }) {
  const [activeTab, setActiveTab] = useState("overview"); // 'overview' | 'find_service' | 'bookings' | 'profile'
  const [bookingFilter, setBookingFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [minPriceFilter, setMinPriceFilter] = useState("");
  const [maxPriceFilter, setMaxPriceFilter] = useState("");
  const [minRatingFilter, setMinRatingFilter] = useState("0");
  const [availableOnlyFilter, setAvailableOnlyFilter] = useState(false);
  const [sortByFilter, setSortByFilter] = useState("");
  const [selectedProviderProfile, setSelectedProviderProfile] = useState(null);
  const [loadingProviderProfile, setLoadingProviderProfile] = useState(false);
  const [categories, setCategories] = useState([
    "Plumbing",
    "Electrician",
    "Cleaning",
    "AC Service",
    "Computer Repair",
    "Carpentry",
  ]);

  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [submittingBooking, setSubmittingBooking] = useState(false);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [reviewBooking, setReviewBooking] = useState(null);
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewComment, setReviewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [alertMsg, setAlertMsg] = useState({ type: "", text: "" });

  const [user, setUser] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [providers, setProviders] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);

  const [newComplaintForm, setNewComplaintForm] = useState({
    complaintType: "Poor Service Quality",
    description: "",
    relatedBookingId: "",
  });
  const [submittingComplaint, setSubmittingComplaint] = useState(false);
  const [showComplaintModal, setShowComplaintModal] = useState(false);

  const [newBookingForm, setNewBookingForm] = useState({
    serviceTitle: "",
    bookingDate: new Date().toISOString().split("T")[0],
    customerAddress: "",
    price: 500,
    notes: "",
    providerId: "",
  });

  const [profileForm, setProfileForm] = useState({
    fullName: "",
    phone: "",
    email: "",
    address: "",
  });

  // Fetch Customer Dashboard Data on Mount
  useEffect(() => {
    fetchCustomerData();
    fetchProvidersList();
    fetchCategories();
    fetchNotifications();

    const notificationInterval = setInterval(fetchNotifications, 30000);

    const storedProvider = sessionStorage.getItem("slsf_selected_provider");
    if (storedProvider) {
      try {
        const p = JSON.parse(storedProvider);
        sessionStorage.removeItem("slsf_selected_provider");
        handleOpenModalForProvider(p);
      } catch (err) {
        console.error("Error opening selected provider modal", err);
      }
    }
    return () => clearInterval(notificationInterval);
  }, []);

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
      const res = await fetch("http://localhost:5000/api/notifications", {
        headers: getAuthHeader(),
      });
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
    try {
      await fetch(`http://localhost:5000/api/notifications/${notificationId}/read`, {
        method: "PUT",
        headers: getAuthHeader(),
      });
      await fetchNotifications();
    } catch (err) {
      console.log("Error marking notification as read:", err.message);
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    try {
      await fetch("http://localhost:5000/api/notifications/read-all", {
        method: "PUT",
        headers: getAuthHeader(),
      });
      await fetchNotifications();
    } catch (err) {
      console.log("Error marking notifications as read:", err.message);
    }
  };

  const fetchCustomerData = async () => {
    setLoading(true);
    setAlertMsg({ type: "", text: "" });

    try {
      const token = localStorage.getItem("slsf_token");
      if (!token) {
        if (onNavigate) onNavigate("/login");
        else window.location.href = "/login";
        return;
      }

      // Fetch Profile
      const profRes = await fetch("http://localhost:5000/api/customer/profile", {
        headers: getAuthHeader(),
      });
      const profData = await profRes.json();

      if (!profRes.ok) {
        throw new Error(profData.message || "Failed to load customer profile");
      }

      setUser(profData.user);
      setProfileForm({
        fullName: profData.user.fullName || "",
        phone: profData.user.phone || "",
        email: profData.user.email || "",
        address: profData.user.address || "",
      });

      // Fetch Bookings
      const bookRes = await fetch("http://localhost:5000/api/customer/bookings", {
        headers: getAuthHeader(),
      });
      const bookData = await bookRes.json();

      if (bookRes.ok) {
        setBookings(bookData.bookings || []);
      }

      // Fetch Complaints
      const compRes = await fetch("http://localhost:5000/api/complaints/my", {
        headers: getAuthHeader(),
      });
      const compData = await compRes.json();
      if (compRes.ok) {
        setComplaints(compData.complaints || []);
      }
    } catch (err) {
      setAlertMsg({ type: "error", text: err.message || "Error loading dashboard data" });
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const res = await fetch("http://localhost:5000/api/services/categories");
      const data = await res.json();
      if (res.ok && data.categories?.length) {
        setCategories(data.categories);
      }
    } catch (err) {
      console.log("Error fetching categories:", err.message);
    }
  };

  const fetchProvidersList = async () => {
    try {
      const res = await fetch("http://localhost:5000/api/providers/list");
      const data = await res.json();
      if (res.ok) {
        setProviders(data.providers || []);
      }
    } catch (err) {
      console.log("Error fetching providers list:", err.message);
    }
  };

  const handleViewProviderProfile = async (provider) => {
    setSelectedProviderProfile(provider);
    setLoadingProviderProfile(true);
    try {
      const res = await fetch(`http://localhost:5000/api/providers/${provider._id}`);
      const data = await res.json();
      if (res.ok && data.provider) {
        setSelectedProviderProfile(data.provider);
      }
    } catch (err) {
      console.log("Error fetching provider details:", err.message);
    } finally {
      setLoadingProviderProfile(false);
    }
  };

  // Submit New Booking
  const handleCreateBooking = async (e) => {
    e.preventDefault();
    setSubmittingBooking(true);
    setAlertMsg({ type: "", text: "" });

    try {
      const response = await fetch("http://localhost:5000/api/customer/bookings", {
        method: "POST",
        headers: getAuthHeader(),
        body: JSON.stringify(newBookingForm),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Failed to create booking");
      }

      setBookings([data.booking, ...bookings]);
      setShowBookingModal(false);
      setActiveTab("bookings");
      setAlertMsg({ type: "success", text: "🎉 Service booking request submitted successfully!" });
      setTimeout(() => setAlertMsg({ type: "", text: "" }), 4000);
    } catch (err) {
      setAlertMsg({ type: "error", text: err.message || "Error creating booking request" });
    } finally {
      setSubmittingBooking(false);
    }
  };

  // Cancel Booking
  const handleCancelBooking = async (bookingId) => {
    if (!window.confirm("Are you sure you want to cancel this booking request?")) return;
    const reason = window.prompt("Cancellation reason (optional):", "") || "";

    try {
      const response = await fetch(`http://localhost:5000/api/customer/bookings/${bookingId}/cancel`, {
        method: "PUT",
        headers: getAuthHeader(),
        body: JSON.stringify({ cancellationReason: reason }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Failed to cancel booking");
      }

      setBookings((prev) =>
        prev.map((b) => (b._id === bookingId ? { ...b, status: "cancelled" } : b))
      );
      setAlertMsg({ type: "success", text: "Booking cancelled successfully" });
      setTimeout(() => setAlertMsg({ type: "", text: "" }), 3000);
    } catch (err) {
      setAlertMsg({ type: "error", text: err.message || "Error cancelling booking" });
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!reviewBooking || !reviewRating) {
      setAlertMsg({ type: "error", text: "Please choose a star rating before submitting." });
      return;
    }

    setSubmittingReview(true);
    setAlertMsg({ type: "", text: "" });
    try {
      const response = await fetch(
        `http://localhost:5000/api/customer/bookings/${reviewBooking._id}/review`,
        {
          method: "POST",
          headers: getAuthHeader(),
          body: JSON.stringify({ rating: reviewRating, comment: reviewComment }),
        }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Failed to submit review");
      }

      setBookings((prev) =>
        prev.map((booking) =>
          booking._id === reviewBooking._id ? { ...booking, review: data.booking.review } : booking
        )
      );
      setReviewBooking(null);
      setReviewRating(0);
      setReviewComment("");
      await fetchProvidersList();
      setAlertMsg({ type: "success", text: "Thank you! Your review has been submitted." });
      setTimeout(() => setAlertMsg({ type: "", text: "" }), 4000);
    } catch (err) {
      setAlertMsg({ type: "error", text: err.message || "Error submitting review" });
    } finally {
      setSubmittingReview(false);
    }
  };

  // Save Profile Changes
  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setAlertMsg({ type: "", text: "" });

    try {
      const response = await fetch("http://localhost:5000/api/customer/profile", {
        method: "PUT",
        headers: getAuthHeader(),
        body: JSON.stringify({
          fullName: profileForm.fullName,
          phone: profileForm.phone,
          address: profileForm.address,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Failed to update profile");
      }

      setUser(data.user);
      localStorage.setItem("slsf_user", JSON.stringify(data.user));
      setAlertMsg({ type: "success", text: "Profile updated successfully!" });
      setTimeout(() => setAlertMsg({ type: "", text: "" }), 3000);
    } catch (err) {
      setAlertMsg({ type: "error", text: err.message || "Error saving profile" });
    } finally {
      setSavingProfile(false);
    }
  };

  // Submit New Complaint (SRS Feature 17)
  const handleCreateComplaint = async (e) => {
    e.preventDefault();
    if (!newComplaintForm.description || !newComplaintForm.description.trim()) {
      setAlertMsg({ type: "error", text: "Please enter a detailed description of your problem." });
      return;
    }

    setSubmittingComplaint(true);
    setAlertMsg({ type: "", text: "" });

    try {
      const response = await fetch("http://localhost:5000/api/complaints", {
        method: "POST",
        headers: getAuthHeader(),
        body: JSON.stringify({
          complaintType: newComplaintForm.complaintType,
          description: newComplaintForm.description.trim(),
          relatedBookingId: newComplaintForm.relatedBookingId || null,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Failed to submit complaint");
      }

      setComplaints([data.complaint, ...complaints]);
      setShowComplaintModal(false);
      setNewComplaintForm({
        complaintType: "Poor Service Quality",
        description: "",
        relatedBookingId: "",
      });
      setActiveTab("complaints");
      setAlertMsg({ type: "success", text: "✅ Complaint submitted successfully! The admin team will review it." });
      setTimeout(() => setAlertMsg({ type: "", text: "" }), 4000);
    } catch (err) {
      setAlertMsg({ type: "error", text: err.message || "Error submitting complaint" });
    } finally {
      setSubmittingComplaint(false);
    }
  };

  // Open booking modal for a specific provider
  const handleOpenModalForProvider = (provider) => {
    setNewBookingForm({
      serviceTitle: `${provider.serviceCategory || "General"} Service`,
      bookingDate: new Date().toISOString().split("T")[0],
      customerAddress: "",
      price: provider.hourlyRate || 500,
      notes: "",
      providerId: provider.user ? (provider.user._id || provider.user) : "",
    });
    setShowBookingModal(true);
  };

  // Handle Logout
  const handleLogout = () => {
    localStorage.removeItem("slsf_token");
    localStorage.removeItem("slsf_user");
    if (onNavigate) onNavigate("/login");
    else window.location.href = "/login";
  };

  // Stats calculation
  const totalBookings = bookings.length;
  const activeBookingsCount = bookings.filter(
    (b) => b.status === "pending" || b.status === "accepted"
  ).length;
  const completedBookingsCount = bookings.filter((b) => b.status === "completed").length;

  const filteredBookings = bookings.filter((b) => {
    if (bookingFilter === "all") return true;
    return b.status === bookingFilter;
  });

  const filteredProviders = providers
    .filter((p) => {
      const matchesCategory =
        categoryFilter === "All" ||
        (p.serviceCategory &&
          p.serviceCategory.toLowerCase().includes(
            categoryFilter.toLowerCase().startsWith("plumb") ? "plumb" : categoryFilter.toLowerCase()
          ));
      const matchesSearch =
        searchQuery === "" ||
        (p.user && p.user.fullName.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (p.serviceCategory && p.serviceCategory.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (p.location && p.location.toLowerCase().includes(searchQuery.toLowerCase()));
      const matchesLocation =
        locationFilter === "" ||
        (p.location && p.location.toLowerCase().includes(locationFilter.toLowerCase()));
      const rate = Number(p.hourlyRate || 0);
      const matchesMinPrice = minPriceFilter === "" || rate >= Number(minPriceFilter);
      const matchesMaxPrice = maxPriceFilter === "" || rate <= Number(maxPriceFilter);
      const matchesMinRating =
        !minRatingFilter ||
        Number(minRatingFilter) === 0 ||
        Number(p.rating || 0) >= Number(minRatingFilter);
      const matchesAvailability = !availableOnlyFilter || p.isAvailable !== false;

      return (
        matchesCategory &&
        matchesSearch &&
        matchesLocation &&
        matchesMinPrice &&
        matchesMaxPrice &&
        matchesMinRating &&
        matchesAvailability
      );
    })
    .sort((a, b) => {
      if (sortByFilter === "price_asc") return (a.hourlyRate || 0) - (b.hourlyRate || 0);
      if (sortByFilter === "price_desc") return (b.hourlyRate || 0) - (a.hourlyRate || 0);
      if (sortByFilter === "rating_desc") return (b.rating || 0) - (a.rating || 0);
      if (sortByFilter === "experience_desc") return (b.experienceYears || 0) - (a.experienceYears || 0);
      return 0;
    });

  return (
    <div className="cd-dashboard-container">
      {/* Top Navbar */}
      <header className="cd-navbar">
        <div className="cd-brand" onClick={() => onNavigate && onNavigate("/")}>
          <div className="cd-brand-icon">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="white"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
          </div>
          <div className="cd-brand-title">
            Smart Local <span>Service Finder</span>
          </div>
        </div>

        <div className="cd-nav-controls">
          <div style={{ position: "relative" }}>
            <button
              onClick={() => setShowNotifications((visible) => !visible)}
              style={{
                position: "relative",
                width: "42px",
                height: "42px",
                borderRadius: "50%",
                border: "1px solid rgba(148,163,184,.25)",
                background: "rgba(30,41,59,.8)",
                color: "#f8fafc",
                cursor: "pointer",
                fontSize: "1.1rem",
              }}
              aria-label="Notifications"
            >
              🔔
              {unreadCount > 0 && (
                <span style={{
                  position: "absolute",
                  top: "-5px",
                  right: "-5px",
                  minWidth: "18px",
                  height: "18px",
                  padding: "0 4px",
                  borderRadius: "9px",
                  background: "#ef4444",
                  color: "white",
                  fontSize: "11px",
                  lineHeight: "18px",
                  fontWeight: "700",
                }}>
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </button>
            {showNotifications && (
              <div style={{
                position: "absolute",
                right: 0,
                top: "50px",
                width: "340px",
                maxHeight: "420px",
                overflowY: "auto",
                borderRadius: "12px",
                border: "1px solid rgba(148,163,184,.2)",
                background: "#1e293b",
                boxShadow: "0 18px 40px rgba(0,0,0,.35)",
                zIndex: 200,
              }}>
                <div style={{ display: "flex", justifyContent: "space-between", padding: "12px 14px", borderBottom: "1px solid rgba(148,163,184,.15)" }}>
                  <strong>Notifications</strong>
                  {unreadCount > 0 && (
                    <button onClick={handleMarkAllNotificationsRead} style={{ border: 0, background: "none", color: "#60a5fa", cursor: "pointer" }}>
                      Mark all read
                    </button>
                  )}
                </div>
                {notifications.length === 0 ? (
                  <div style={{ padding: "24px", textAlign: "center", color: "#94a3b8" }}>No notifications yet</div>
                ) : notifications.map((item) => (
                  <button
                    key={item._id}
                    onClick={() => handleMarkNotificationRead(item._id)}
                    style={{
                      display: "block",
                      width: "100%",
                      textAlign: "left",
                      padding: "12px 14px",
                      border: 0,
                      borderBottom: "1px solid rgba(148,163,184,.1)",
                      background: item.isRead ? "transparent" : "rgba(37,99,235,.14)",
                      color: "#f8fafc",
                      cursor: "pointer",
                    }}
                  >
                    <strong style={{ display: "block", marginBottom: "4px" }}>{item.title}</strong>
                    <span style={{ color: "#cbd5e1", fontSize: "13px" }}>{item.message}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="cd-user-profile-badge">
            <div className="cd-avatar">
              {user ? user.fullName.charAt(0).toUpperCase() : "C"}
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontWeight: "700", fontSize: "0.95rem" }}>
                {user ? user.fullName : "Customer"}
              </span>
              <span style={{ fontSize: "0.75rem", color: "var(--cd-text-muted)" }}>
                Customer Account
              </span>
            </div>
            <button className="cd-btn-logout" onClick={handleLogout}>
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="cd-main-content">
        {/* Welcome Section */}
        <div className="cd-welcome-section">
          <div className="cd-welcome-title">
            <h1>Welcome, {user ? user.fullName : "Customer"}! 👋</h1>
            <p>Find the best local services near you & manage your bookings.</p>
          </div>

          <button
            className="cd-btn-book-new"
            onClick={() => setShowBookingModal(true)}
          >
            <span>➕</span> Request New Service
          </button>
        </div>

        {/* Global Alert Message */}
        {alertMsg.text && (
          <div className={`cd-alert ${alertMsg.type}`}>
            {alertMsg.type === "error" ? "⚠️ " : "✅ "}
            {alertMsg.text}
          </div>
        )}

        {/* Stats Cards Row */}
        <div className="cd-stats-grid">
          <div className="cd-stat-card">
            <div className="cd-stat-icon blue">📋</div>
            <div className="cd-stat-info">
              <h4>Total Bookings</h4>
              <div className="cd-stat-value">{totalBookings}</div>
            </div>
          </div>

          <div className="cd-stat-card">
            <div className="cd-stat-icon yellow">⏳</div>
            <div className="cd-stat-info">
              <h4>Active Bookings</h4>
              <div className="cd-stat-value">{activeBookingsCount}</div>
            </div>
          </div>

          <div className="cd-stat-card">
            <div className="cd-stat-icon green">⭐</div>
            <div className="cd-stat-info">
              <h4>Completed Services</h4>
              <div className="cd-stat-value">{completedBookingsCount}</div>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="cd-tabs">
          <button
            className={`cd-tab-btn ${activeTab === "overview" ? "active" : ""}`}
            onClick={() => setActiveTab("overview")}
          >
            📊 Dashboard Overview
          </button>
          <button
            className={`cd-tab-btn ${activeTab === "find_service" ? "active" : ""}`}
            onClick={() => setActiveTab("find_service")}
          >
            🔍 Find Service ({providers.length})
          </button>
          <button
            className={`cd-tab-btn ${activeTab === "bookings" ? "active" : ""}`}
            onClick={() => setActiveTab("bookings")}
          >
            📅 My Bookings ({bookings.length})
          </button>
          <button
            className={`cd-tab-btn ${activeTab === "complaints" ? "active" : ""}`}
            onClick={() => setActiveTab("complaints")}
          >
            🛡️ Help & Complaints ({complaints.length})
          </button>
          <button
            className={`cd-tab-btn ${activeTab === "profile" ? "active" : ""}`}
            onClick={() => setActiveTab("profile")}
          >
            👤 My Profile
          </button>
        </div>

        {/* Loading Spinner */}
        {loading ? (
          <div className="cd-empty-state">
            <div className="cd-empty-state-icon">🔄</div>
            <h3>Loading dashboard data from database...</h3>
          </div>
        ) : (
          <>
            {/* TAB 1: OVERVIEW */}
            {activeTab === "overview" && (
              <div className="cd-section-card">
                <div className="cd-section-header">
                  <h3>Recent Service Bookings</h3>
                  <button
                    className="cd-filter-btn"
                    onClick={() => setActiveTab("bookings")}
                  >
                    View All Bookings →
                  </button>
                </div>

                {bookings.length === 0 ? (
                  <div className="cd-empty-state">
                    <div className="cd-empty-state-icon">📭</div>
                    <h3>No service bookings found</h3>
                    <p>Click "Request New Service" above to book your first service!</p>
                  </div>
                ) : (
                  <div className="cd-bookings-list">
                    {bookings.slice(0, 4).map((booking) => (
                      <div className="cd-booking-item" key={booking._id}>
                        <div className="cd-booking-main">
                          <h4>{booking.serviceTitle}</h4>
                          <div className="cd-booking-details">
                            <div className="cd-detail-item">📍 {booking.customerAddress}</div>
                            <div className="cd-detail-item">📅 {booking.bookingDate}</div>
                            <div className="cd-detail-item" style={{ color: "#60a5fa", fontWeight: "700" }}>
                              ৳{booking.price}
                            </div>
                          </div>
                        </div>

                        <div className="cd-booking-actions">
                          <span className={`cd-booking-badge ${booking.status}`}>
                            {booking.status}
                          </span>
                          {booking.status === "pending" && (
                            <button
                              className="cd-btn-cancel-req"
                              onClick={() => handleCancelBooking(booking._id)}
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: FIND SERVICE */}
            {activeTab === "find_service" && (
              <div className="cd-section-card">
                <div className="cd-section-header" style={{ flexDirection: "column", alignItems: "flex-start", gap: "12px" }}>
                  <h3>Find Local Service Providers</h3>

                  {/* Dynamic Category Filter Chips (SRS Feature 18) */}
                  <div className="cd-filter-group" style={{ flexWrap: "wrap" }}>
                    {["All", ...categories].map((cat) => (
                      <button
                        key={cat}
                        className={`cd-filter-btn ${categoryFilter === cat ? "active" : ""}`}
                        onClick={() => setCategoryFilter(cat)}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  {/* Advanced Filter Controls (SRS Feature 4) */}
                  <div className="cd-advanced-filters">
                    <div className="cd-filter-input-group">
                      <label>Search Keyword</label>
                      <input
                        type="text"
                        placeholder="Name or service..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                      />
                    </div>
                    <div className="cd-filter-input-group">
                      <label>Location</label>
                      <input
                        type="text"
                        placeholder="e.g. Banani, Dhaka"
                        value={locationFilter}
                        onChange={(e) => setLocationFilter(e.target.value)}
                      />
                    </div>
                    <div className="cd-filter-input-group">
                      <label>Min Price (৳)</label>
                      <input
                        type="number"
                        min="0"
                        placeholder="0"
                        value={minPriceFilter}
                        onChange={(e) => setMinPriceFilter(e.target.value)}
                      />
                    </div>
                    <div className="cd-filter-input-group">
                      <label>Max Price (৳)</label>
                      <input
                        type="number"
                        min="0"
                        placeholder="Any"
                        value={maxPriceFilter}
                        onChange={(e) => setMaxPriceFilter(e.target.value)}
                      />
                    </div>
                    <div className="cd-filter-input-group">
                      <label>Min Rating</label>
                      <select
                        value={minRatingFilter}
                        onChange={(e) => setMinRatingFilter(e.target.value)}
                      >
                        <option value="0">All Ratings</option>
                        <option value="3">3.0★ & above</option>
                        <option value="4">4.0★ & above</option>
                        <option value="4.5">4.5★ & above</option>
                      </select>
                    </div>
                    <div className="cd-filter-input-group">
                      <label>Sort By</label>
                      <select
                        value={sortByFilter}
                        onChange={(e) => setSortByFilter(e.target.value)}
                      >
                        <option value="">Default</option>
                        <option value="rating_desc">Highest Rated</option>
                        <option value="price_asc">Price: Low to High</option>
                        <option value="price_desc">Price: High to Low</option>
                        <option value="experience_desc">Most Experienced</option>
                      </select>
                    </div>
                    <label className="cd-filter-check">
                      <input
                        type="checkbox"
                        checked={availableOnlyFilter}
                        onChange={(e) => setAvailableOnlyFilter(e.target.checked)}
                      />
                      Available Only
                    </label>
                  </div>
                </div>

                {filteredProviders.length === 0 ? (
                  <div className="cd-empty-state">
                    <div className="cd-empty-state-icon">🛠️</div>
                    <h3>No service providers found matching your filters</h3>
                    <p>Try adjusting price, rating, location, or switching categories.</p>
                  </div>
                ) : (
                  <div className="cd-providers-grid">
                    {filteredProviders.map((provider) => (
                      <div className="cd-provider-card" key={provider._id}>
                        <div className="cd-provider-header">
                          <div className="cd-provider-avatar">
                            {provider.user ? provider.user.fullName.charAt(0) : "P"}
                          </div>
                          <div className="cd-provider-name">
                            <h4>{provider.user ? provider.user.fullName : "Service Provider"}</h4>
                            <div className="cd-provider-category">{provider.serviceCategory}</div>
                          </div>
                        </div>

                        <div className="cd-provider-meta">
                          <div>📍 Location: {provider.location || "Dhaka"}</div>
                          <div>💰 Hourly Rate: ৳{provider.hourlyRate || 500}/hr</div>
                          <div>
                            ⭐ Rating: {provider.reviewCount ? `${provider.rating} / 5.0 (${provider.reviewCount} reviews)` : "No reviews yet"}
                          </div>
                          <div>💼 Experience: {provider.experienceYears || 2} Years</div>
                          <div>
                            {provider.isAvailable !== false ? "🟢 Available for Jobs" : "🔴 Currently Busy"}
                          </div>
                        </div>

                        <div className="cd-provider-actions">
                          <button
                            type="button"
                            className="cd-btn-view-profile"
                            onClick={() => handleViewProviderProfile(provider)}
                          >
                            View Profile
                          </button>
                          <button
                            className="cd-btn-request-service"
                            onClick={() => handleOpenModalForProvider(provider)}
                            disabled={provider.isAvailable === false}
                          >
                            {provider.isAvailable !== false ? "Request Booking" : "Busy"}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: MY BOOKINGS */}
            {activeTab === "bookings" && (
              <div className="cd-section-card">
                <div className="cd-section-header">
                  <h3>All Service Bookings</h3>
                  <div className="cd-filter-group">
                    {["all", "pending", "accepted", "completed", "cancelled"].map((filter) => (
                      <button
                        key={filter}
                        className={`cd-filter-btn ${bookingFilter === filter ? "active" : ""}`}
                        onClick={() => setBookingFilter(filter)}
                      >
                        {filter.charAt(0).toUpperCase() + filter.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredBookings.length === 0 ? (
                  <div className="cd-empty-state">
                    <div className="cd-empty-state-icon">🔍</div>
                    <h3>No {bookingFilter !== "all" ? bookingFilter : ""} bookings found</h3>
                  </div>
                ) : (
                  <div className="cd-bookings-list">
                    {filteredBookings.map((booking) => (
                      <div className="cd-booking-item" key={booking._id}>
                        <div className="cd-booking-main">
                          <h4>{booking.serviceTitle}</h4>
                          <div className="cd-booking-details" style={{ marginBottom: "8px" }}>
                            <div className="cd-detail-item">👤 {booking.customerName} ({booking.customerPhone})</div>
                            <div className="cd-detail-item">📍 {booking.customerAddress}</div>
                            <div className="cd-detail-item">📅 {booking.bookingDate}</div>
                            <div className="cd-detail-item" style={{ color: "#60a5fa", fontWeight: "700" }}>
                              Price: ৳{booking.price}
                            </div>
                          </div>
                          {booking.notes && (
                            <p style={{ fontSize: "0.88rem", color: "#94a3b8", fontStyle: "italic" }}>
                              Notes: "{booking.notes}"
                            </p>
                          )}
                          {booking.review?.rating && (
                            <div className="cd-review-summary">
                              <strong>Your review: {"★".repeat(booking.review.rating)}</strong>
                              {booking.review.comment && <span>{booking.review.comment}</span>}
                            </div>
                          )}
                        </div>

                        <div className="cd-booking-actions">
                          <span className={`cd-booking-badge ${booking.status}`}>
                            {booking.status}
                          </span>
                          {booking.status === "pending" && (
                            <button
                              className="cd-btn-cancel-req"
                              onClick={() => handleCancelBooking(booking._id)}
                            >
                              Cancel Booking
                            </button>
                          )}
                          {booking.status === "completed" && booking.provider && !booking.review?.rating && (
                            <button
                              className="cd-btn-review"
                              onClick={() => {
                                setReviewBooking(booking);
                                setReviewRating(0);
                                setReviewComment("");
                              }}
                            >
                              Rate service
                            </button>
                          )}
                          <button
                            className="cd-btn-complaint"
                            onClick={() => {
                              setNewComplaintForm({
                                complaintType: "Poor Service Quality",
                                description: "",
                                relatedBookingId: booking._id,
                              });
                              setShowComplaintModal(true);
                            }}
                          >
                            ⚠️ Report
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: MY PROFILE */}
            {activeTab === "profile" && (
              <div className="cd-section-card">
                <div className="cd-section-header">
                  <h3>Edit Personal Profile</h3>
                </div>

                <form onSubmit={handleSaveProfile} className="cd-form-grid">
                  <div className="cd-form-group">
                    <label>Full Name</label>
                    <input
                      type="text"
                      value={profileForm.fullName}
                      onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })}
                      required
                    />
                  </div>

                  <div className="cd-form-group">
                    <label>Phone Number</label>
                    <input
                      type="text"
                      value={profileForm.phone}
                      onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                      required
                    />
                  </div>

                  <div className="cd-form-group full-width">
                    <label>Address</label>
                    <input
                      type="text"
                      value={profileForm.address}
                      onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                      placeholder="House, road, area, city"
                      required
                    />
                  </div>

                  <div className="cd-form-group full-width">
                    <label>Email Address (Read-only)</label>
                    <input
                      type="email"
                      value={profileForm.email}
                      disabled
                      style={{ opacity: 0.6, cursor: "not-allowed" }}
                    />
                  </div>

                  <div className="cd-form-group full-width" style={{ marginTop: "10px" }}>
                    <button type="submit" className="cd-btn-submit-booking" disabled={savingProfile}>
                      {savingProfile ? "Saving Profile..." : "💾 Save Profile Changes"}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* TAB 5: COMPLAINTS & SUPPORT (SRS FEATURE 17) */}
            {activeTab === "complaints" && (
              <div className="cd-section-card">
                <div className="cd-section-header">
                  <div>
                    <h3>Complaint & Support Center 🛡️</h3>
                    <p style={{ margin: "4px 0 0 0", color: "var(--cd-text-muted)", fontSize: "0.85rem" }}>
                      Report any issues with services, pricing or providers. Our administrative team will review and respond.
                    </p>
                  </div>
                  <button
                    className="cd-btn-book-new"
                    onClick={() => {
                      setNewComplaintForm({
                        complaintType: "Poor Service Quality",
                        description: "",
                        relatedBookingId: "",
                      });
                      setShowComplaintModal(true);
                    }}
                  >
                    <span>➕</span> File New Complaint
                  </button>
                </div>

                {complaints.length === 0 ? (
                  <div className="cd-empty-state">
                    <div className="cd-empty-state-icon">🛡️</div>
                    <h3>No complaints filed yet</h3>
                    <p>Have an issue with a completed or active booking? Submit a complaint ticket and get assistance.</p>
                  </div>
                ) : (
                  <div className="cd-complaint-list">
                    {complaints.map((c) => (
                      <div key={c._id} className="cd-complaint-card">
                        <div className="cd-complaint-header">
                          <span className="cd-complaint-type-badge">
                            📌 {c.complaintType}
                          </span>
                          <span className={`cd-complaint-status-badge ${c.status}`}>
                            {c.status === "pending" && "⏳ Pending Review"}
                            {c.status === "in_progress" && "🔄 In Progress"}
                            {c.status === "resolved" && "✅ Resolved"}
                            {c.status === "rejected" && "❌ Closed / Rejected"}
                          </span>
                        </div>

                        <div className="cd-complaint-desc">
                          "{c.description}"
                        </div>

                        <div className="cd-complaint-meta">
                          <span>📅 Filed: {new Date(c.createdAt).toLocaleDateString()}</span>
                          {c.relatedBooking && (
                            <span>
                              🔗 Service: <strong>{c.relatedBooking.serviceTitle}</strong> (৳{c.relatedBooking.price})
                            </span>
                          )}
                          {c.againstUser && (
                            <span>
                              👤 Reported: <strong>{c.againstUser.fullName}</strong> ({c.againstUser.role})
                            </span>
                          )}
                        </div>

                        {c.adminResponse && (
                          <div className="cd-admin-reply-box">
                            <div className="cd-admin-reply-title">
                              🛡️ Administrator Resolution / Response:
                            </div>
                            <div className="cd-admin-reply-text">
                              {c.adminResponse}
                            </div>
                            {c.resolvedAt && (
                              <div style={{ fontSize: "0.75rem", color: "var(--cd-text-muted)", marginTop: "4px" }}>
                                Resolved on {new Date(c.resolvedAt).toLocaleDateString()}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </main>

      {/* NEW BOOKING MODAL */}
      {showBookingModal && (
        <div className="cd-modal-overlay">
          <div className="cd-modal">
            <div className="cd-modal-header">
              <h3>Book a Local Service</h3>
              <button className="cd-btn-close" onClick={() => setShowBookingModal(false)}>
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateBooking} className="cd-form-grid">
              <div className="cd-form-group full-width">
                <label>Service Type / Title</label>
                <select
                  value={newBookingForm.serviceTitle}
                  onChange={(e) => setNewBookingForm({ ...newBookingForm, serviceTitle: e.target.value })}
                  required
                >
                  <option value="">-- Select a Service --</option>
                  {categories.map((cat) => (
                    <option key={cat} value={`${cat} Service`}>
                      {cat} Service
                    </option>
                  ))}
                  {newBookingForm.serviceTitle &&
                    !categories.some((cat) => `${cat} Service` === newBookingForm.serviceTitle) && (
                      <option value={newBookingForm.serviceTitle}>{newBookingForm.serviceTitle}</option>
                    )}
                </select>
              </div>

              <div className="cd-form-group">
                <label>Preferred Date</label>
                <input
                  type="text"
                  placeholder="e.g. 25 Sep 2026 or Tomorrow 10am"
                  value={newBookingForm.bookingDate}
                  onChange={(e) => setNewBookingForm({ ...newBookingForm, bookingDate: e.target.value })}
                  required
                />
              </div>

              <div className="cd-form-group">
                <label>Estimated Price (৳ BDT)</label>
                <input
                  type="number"
                  value={newBookingForm.price}
                  onChange={(e) => setNewBookingForm({ ...newBookingForm, price: e.target.value })}
                  required
                />
              </div>

              <div className="cd-form-group full-width">
                <label>Service Address / Location</label>
                <input
                  type="text"
                  placeholder="e.g. House 14, Road 5, Banani, Dhaka"
                  value={newBookingForm.customerAddress}
                  onChange={(e) => setNewBookingForm({ ...newBookingForm, customerAddress: e.target.value })}
                  required
                />
              </div>

              <div className="cd-form-group full-width">
                <label>Special Instructions / Notes</label>
                <textarea
                  rows="3"
                  placeholder="Explain your problem or special request..."
                  value={newBookingForm.notes}
                  onChange={(e) => setNewBookingForm({ ...newBookingForm, notes: e.target.value })}
                ></textarea>
              </div>

              <div className="cd-form-group full-width">
                <button type="submit" className="cd-btn-submit-booking" disabled={submittingBooking}>
                  {submittingBooking ? "Submitting Request..." : "🚀 Confirm & Request Booking"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {reviewBooking && (
        <div className="cd-modal-overlay">
          <div className="cd-modal">
            <div className="cd-modal-header">
              <h3>Review {reviewBooking.serviceTitle}</h3>
              <button
                className="cd-btn-close"
                onClick={() => setReviewBooking(null)}
                aria-label="Close review form"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSubmitReview} className="cd-form-grid">
              <div className="cd-form-group full-width">
                <label>Your rating</label>
                <div className="cd-rating-picker" role="group" aria-label="Choose a rating from 1 to 5 stars">
                  {[1, 2, 3, 4, 5].map((rating) => (
                    <button
                      key={rating}
                      type="button"
                      className={rating <= reviewRating ? "selected" : ""}
                      onClick={() => setReviewRating(rating)}
                      aria-label={`${rating} star${rating > 1 ? "s" : ""}`}
                      aria-pressed={reviewRating === rating}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </div>
              <div className="cd-form-group full-width">
                <label htmlFor="review-comment">Review (optional)</label>
                <textarea
                  id="review-comment"
                  rows="4"
                  maxLength="500"
                  placeholder="Share your experience with this service..."
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                />
                <span className="cd-review-counter">{reviewComment.length}/500</span>
              </div>
              <div className="cd-form-group full-width">
                <button
                  type="submit"
                  className="cd-btn-submit-booking"
                  disabled={submittingReview || !reviewRating}
                >
                  {submittingReview ? "Submitting review..." : "Submit Review"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* COMPLAINT MODAL (SRS FEATURE 17) */}
      {showComplaintModal && (
        <div className="cd-modal-overlay">
          <div className="cd-modal">
            <div className="cd-modal-header">
              <h3>File a Complaint / Report Problem</h3>
              <button className="cd-btn-close" onClick={() => setShowComplaintModal(false)}>
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateComplaint} className="cd-form-grid">
              <div className="cd-form-group full-width">
                <label>Complaint Type / Category</label>
                <select
                  value={newComplaintForm.complaintType}
                  onChange={(e) => setNewComplaintForm({ ...newComplaintForm, complaintType: e.target.value })}
                  required
                >
                  <option value="Poor Service Quality">⚠️ Poor Service Quality</option>
                  <option value="Overcharging / Price Issue">💰 Overcharging / Unexpected Charges</option>
                  <option value="Provider Did Not Arrive">⏰ Provider Did Not Arrive / Missing Appointment</option>
                  <option value="Unprofessional Behavior">🗣️ Rude or Unprofessional Behavior</option>
                  <option value="Cancellation / Delay Issue">🚫 Unjustified Cancellation or Delay</option>
                  <option value="Account or Payment Problem">💳 Account or Payment Problem</option>
                  <option value="Other">📝 Other Problem</option>
                </select>
              </div>

              <div className="cd-form-group full-width">
                <label>Related Booking (Optional)</label>
                <select
                  value={newComplaintForm.relatedBookingId}
                  onChange={(e) => setNewComplaintForm({ ...newComplaintForm, relatedBookingId: e.target.value })}
                >
                  <option value="">-- No specific booking / General issue --</option>
                  {bookings.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.serviceTitle} on {b.bookingDate} (৳{b.price}) [{b.status}]
                    </option>
                  ))}
                </select>
              </div>

              <div className="cd-form-group full-width">
                <label>Problem Description</label>
                <textarea
                  rows="4"
                  placeholder="Please describe what happened in detail so the admin team can investigate..."
                  value={newComplaintForm.description}
                  onChange={(e) => setNewComplaintForm({ ...newComplaintForm, description: e.target.value })}
                  required
                ></textarea>
              </div>

              <div className="cd-form-group full-width">
                <button type="submit" className="cd-btn-submit-booking" disabled={submittingComplaint}>
                  {submittingComplaint ? "Submitting..." : "🛡️ Submit Complaint for Review"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DETAILED PROVIDER PROFILE MODAL (SRS FEATURE 5) */}
      {selectedProviderProfile && (
        <div className="cd-modal-overlay" onClick={() => setSelectedProviderProfile(null)}>
          <div className="cd-modal cd-profile-modal" onClick={(e) => e.stopPropagation()}>
            <div className="cd-modal-header">
              <div className="cd-provider-header" style={{ marginBottom: 0 }}>
                <div className="cd-provider-avatar">
                  {selectedProviderProfile.user?.fullName?.charAt(0).toUpperCase() || "P"}
                </div>
                <div>
                  <h3 style={{ margin: 0 }}>
                    {selectedProviderProfile.user?.fullName || "Service Provider"}
                  </h3>
                  <div style={{ display: "flex", gap: "8px", alignItems: "center", marginTop: "4px", flexWrap: "wrap" }}>
                    <span className="cd-provider-category">{selectedProviderProfile.serviceCategory}</span>
                    {selectedProviderProfile.verificationStatus === "verified" && (
                      <span style={{ fontSize: "0.75rem", color: "#34d399", fontWeight: 700 }}>
                        🛡️ Verified
                      </span>
                    )}
                    <span style={{ fontSize: "0.75rem", color: selectedProviderProfile.isAvailable !== false ? "#34d399" : "#f87171" }}>
                      {selectedProviderProfile.isAvailable !== false ? "🟢 Available" : "🔴 Busy"}
                    </span>
                  </div>
                </div>
              </div>
              <button className="cd-btn-close" onClick={() => setSelectedProviderProfile(null)}>
                ✕
              </button>
            </div>

            <p style={{ color: "#cbd5e1", fontSize: "0.92rem", lineHeight: 1.6 }}>
              {selectedProviderProfile.bio || "Experienced local service professional dedicated to quality work."}
            </p>

            <div className="cd-profile-stats">
              <div className="cd-profile-stat-box">
                <span>Hourly Rate</span>
                <strong>৳{selectedProviderProfile.hourlyRate || 500}/hr</strong>
              </div>
              <div className="cd-profile-stat-box">
                <span>Service Area</span>
                <strong>📍 {selectedProviderProfile.location || "Dhaka"}</strong>
              </div>
              <div className="cd-profile-stat-box">
                <span>Experience</span>
                <strong>💼 {selectedProviderProfile.experienceYears || 2} Years</strong>
              </div>
              <div className="cd-profile-stat-box">
                <span>Completed Jobs</span>
                <strong>✅ {selectedProviderProfile.completedJobsCount || 0}</strong>
              </div>
            </div>

            <div>
              <h4 style={{ margin: "0 0 8px 0", fontSize: "1rem" }}>
                Customer Reviews (
                {selectedProviderProfile.reviewCount
                  ? `⭐ ${selectedProviderProfile.rating} · ${selectedProviderProfile.reviewCount}`
                  : "0"}
                )
              </h4>

              {loadingProviderProfile ? (
                <p style={{ color: "var(--cd-text-muted)", fontSize: "0.88rem" }}>
                  Loading reviews from MongoDB...
                </p>
              ) : selectedProviderProfile.reviews?.length ? (
                <div className="cd-profile-reviews">
                  {selectedProviderProfile.reviews.map((rev, idx) => (
                    <div key={rev._id || idx} className="cd-profile-review-card">
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
                        <strong>{rev.customerName}</strong>
                        <span style={{ color: "#fbbf24", fontWeight: 700 }}>
                          {"★".repeat(rev.rating)} ({rev.rating}/5)
                        </span>
                      </div>
                      <div style={{ fontSize: "0.78rem", color: "var(--cd-text-muted)", marginBottom: "4px" }}>
                        {rev.serviceTitle}
                        {rev.createdAt && ` · ${new Date(rev.createdAt).toLocaleDateString()}`}
                      </div>
                      {rev.comment && (
                        <div style={{ fontSize: "0.88rem", color: "#e2e8f0", fontStyle: "italic" }}>
                          "{rev.comment}"
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p style={{ color: "var(--cd-text-muted)", fontSize: "0.88rem" }}>
                  No customer reviews yet for this provider.
                </p>
              )}
            </div>

            <div style={{ display: "flex", gap: "10px", marginTop: "18px", justifyContent: "flex-end" }}>
              <button
                type="button"
                className="cd-filter-btn"
                onClick={() => setSelectedProviderProfile(null)}
              >
                Close
              </button>
              <button
                type="button"
                className="cd-btn-request-service"
                style={{ width: "auto", padding: "10px 20px" }}
                disabled={selectedProviderProfile.isAvailable === false}
                onClick={() => {
                  const target = selectedProviderProfile;
                  setSelectedProviderProfile(null);
                  handleOpenModalForProvider(target);
                }}
              >
                {selectedProviderProfile.isAvailable !== false ? "Request Service 📅" : "Currently Busy"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default CustomerDashboard;

import React, { useState, useEffect } from "react";
import "./Home.css";

function Home({ onNavigate }) {
  const [user, setUser] = useState(null);
  const [providers, setProviders] = useState([]);
  const [loadingProviders, setLoadingProviders] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [locationQuery, setLocationQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");

  // Advanced Filter States (SRS Feature 4)
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [minRating, setMinRating] = useState("0");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [sortBy, setSortBy] = useState("");

  // Detailed Provider Profile Modal State (SRS Feature 5)
  const [selectedProviderProfile, setSelectedProviderProfile] = useState(null);
  const [loadingProfileDetails, setLoadingProfileDetails] = useState(false);

  // Dynamic Categories from MongoDB (SRS Feature 18)
  const [categoryList, setCategoryList] = useState([
    { name: "Plumbing", icon: "🔧", description: "Pipe repair, leakage, tap fixes and water tanks." },
    { name: "Electrician", icon: "⚡", description: "House wiring, circuits, switches, fan and appliance fixes." },
    { name: "Cleaning", icon: "🧹", description: "Deep home cleaning, sofa, carpet and bathroom sanitation." },
    { name: "Computer Repair", icon: "💻", description: "Laptop repair, PC building, OS setup and diagnostics." },
  ]);
  const [categories, setCategories] = useState([
    "All",
    "Plumbing",
    "Electrician",
    "Cleaning",
    "Computer Repair",
  ]);

  useEffect(() => {
    const savedUser = localStorage.getItem("slsf_user");
    if (savedUser) {
      try {
        setUser(JSON.parse(savedUser));
      } catch (e) {
        console.error("Error parsing user from localStorage", e);
      }
    }

    fetchProviders();
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    try {
      const res = await fetch("http://localhost:5000/api/services/categories");
      if (res.ok) {
        const data = await res.json();
        if (data.categories && data.categories.length > 0) {
          setCategories(["All", ...data.categories]);
        }
        if (data.categoryList && data.categoryList.length > 0) {
          setCategoryList(data.categoryList);
        }
      }
    } catch (err) {
      console.log("Notice: using default categories", err.message);
    }
  };

  const fetchProviders = async (overrides = {}) => {
    const cat = overrides.category !== undefined ? overrides.category : selectedCategory;
    const search = overrides.search !== undefined ? overrides.search : searchQuery;
    const loc = overrides.location !== undefined ? overrides.location : locationQuery;
    const minP = overrides.minPrice !== undefined ? overrides.minPrice : minPrice;
    const maxP = overrides.maxPrice !== undefined ? overrides.maxPrice : maxPrice;
    const minR = overrides.minRating !== undefined ? overrides.minRating : minRating;
    const avail = overrides.availableOnly !== undefined ? overrides.availableOnly : availableOnly;
    const sort = overrides.sortBy !== undefined ? overrides.sortBy : sortBy;

    setLoadingProviders(true);
    try {
      const params = new URLSearchParams();
      params.append("verifiedOnly", "true");
      if (cat && cat !== "All") params.append("category", cat);
      if (search && search.trim()) params.append("search", search.trim());
      if (loc && loc.trim()) params.append("location", loc.trim());
      if (minP !== "" && minP !== null) params.append("minPrice", minP);
      if (maxP !== "" && maxP !== null) params.append("maxPrice", maxP);
      if (minR && Number(minR) > 0) params.append("minRating", minR);
      if (avail) params.append("availableOnly", "true");
      if (sort) params.append("sortBy", sort);

      const res = await fetch(`http://localhost:5000/api/providers/list?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setProviders(data.providers || []);
      }
    } catch (err) {
      console.error("Error fetching providers from MongoDB:", err);
    } finally {
      setLoadingProviders(false);
    }
  };

  const handleSearch = (e) => {
    if (e) e.preventDefault();
    fetchProviders();

    const resultsEl = document.getElementById("providers-section");
    if (resultsEl) {
      resultsEl.scrollIntoView({ behavior: "smooth" });
    }
  };

  const handleCategorySelect = (category) => {
    setSelectedCategory(category);
    fetchProviders({ category });

    const resultsEl = document.getElementById("providers-section");
    if (resultsEl) {
      resultsEl.scrollIntoView({ behavior: "smooth" });
    }
  };

  const handleResetFilters = () => {
    setSelectedCategory("All");
    setSearchQuery("");
    setLocationQuery("");
    setMinPrice("");
    setMaxPrice("");
    setMinRating("0");
    setAvailableOnly(false);
    setSortBy("");
    fetchProviders({
      category: "All",
      search: "",
      location: "",
      minPrice: "",
      maxPrice: "",
      minRating: "0",
      availableOnly: false,
      sortBy: "",
    });
  };

  // Load full provider profile & reviews (SRS Feature 5)
  const handleViewProviderProfile = async (provider) => {
    setSelectedProviderProfile(provider);
    setLoadingProfileDetails(true);
    try {
      const res = await fetch(`http://localhost:5000/api/providers/${provider._id}`);
      if (res.ok) {
        const data = await res.json();
        if (data.provider) {
          setSelectedProviderProfile(data.provider);
        }
      }
    } catch (err) {
      console.error("Error fetching provider profile details:", err);
    } finally {
      setLoadingProfileDetails(false);
    }
  };

  const handleBookProvider = (provider) => {
    sessionStorage.setItem("slsf_selected_provider", JSON.stringify(provider));

    if (!user) {
      if (onNavigate) onNavigate("/login");
      else window.location.href = "/login";
      return;
    }

    if (user.role === "customer") {
      if (onNavigate) onNavigate("/customer-dashboard");
      else window.location.href = "/customer-dashboard";
    } else {
      alert("Please log in with a Customer account to book this service.");
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("slsf_token");
    localStorage.removeItem("slsf_user");
    setUser(null);
  };

  const handleNav = (e, path) => {
    if (onNavigate) {
      e.preventDefault();
      onNavigate(path);
    }
  };

  return (
    <div className="home">
      {/* Navbar */}
      <nav className="navbar">
        <div className="logo" onClick={(e) => handleNav(e, "/")} style={{ cursor: "pointer" }}>
          Smart<span>Finder</span>
        </div>

        <div className="nav-links">
          <a href="/" onClick={(e) => handleNav(e, "/")}>
            Home
          </a>
          <a href="#services">Services</a>
          <a href="#providers-section">Providers</a>
          <a href="#how">How It Works</a>
          {user ? (
            <div className="user-badge-group" style={{ display: "inline-flex", alignItems: "center", gap: "10px" }}>
              <span style={{ color: "#334155", fontSize: "0.9rem", fontWeight: "600" }}>
                👤 {user.fullName} ({user.role})
              </span>
              <a
                href={
                  user.role === "admin"
                    ? "/admin-dashboard"
                    : user.role === "provider"
                    ? "/provider-dashboard"
                    : "/customer-dashboard"
                }
                onClick={(e) =>
                  handleNav(
                    e,
                    user.role === "admin"
                      ? "/admin-dashboard"
                      : user.role === "provider"
                      ? "/provider-dashboard"
                      : "/customer-dashboard"
                  )
                }
                style={{
                  background: "linear-gradient(135deg, #2563eb, #3b82f6)",
                  color: "white",
                  padding: "6px 14px",
                  borderRadius: "6px",
                  textDecoration: "none",
                  fontWeight: "600",
                  fontSize: "0.85rem",
                }}
              >
                📊 Dashboard
              </a>
              <button
                onClick={handleLogout}
                style={{
                  background: "#e74c3c",
                  color: "white",
                  border: "none",
                  padding: "6px 12px",
                  borderRadius: "4px",
                  cursor: "pointer",
                  fontSize: "0.85rem",
                  fontWeight: "600",
                }}
              >
                Logout
              </button>
            </div>
          ) : (
            <>
              <a href="/login" onClick={(e) => handleNav(e, "/login")}>
                Login
              </a>
              <a
                href="/register"
                className="register-btn"
                onClick={(e) => handleNav(e, "/register")}
              >
                Register
              </a>
            </>
          )}
        </div>
      </nav>

      {/* Hero Section */}
      <section className="hero">
        <div className="hero-content">
          <h1>
            Find Trusted Local
            <span> Services Near You</span>
          </h1>

          <p>
            Connect with verified local service professionals directly from our platform.
            Compare prices, check authentic customer ratings, and book with ease.
          </p>

          <form onSubmit={handleSearch} className="search-box">
            <input
              type="text"
              placeholder="What service do you need? (e.g. Plumbing, Electrician)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />

            <input
              type="text"
              placeholder="Enter location (e.g. Dhaka, Banani, Mirpur)"
              value={locationQuery}
              onChange={(e) => setLocationQuery(e.target.value)}
            />

            <button type="submit">Search</button>
          </form>
        </div>
      </section>

      {/* Popular Services Section (Dynamic from MongoDB) */}
      <section className="services" id="services">
        <h2>Popular Services</h2>
        <p className="section-text">
          Select a category to view verified service specialists from MongoDB
        </p>

        <div className="service-container">
          {categoryList.slice(0, 8).map((cat) => (
            <div
              key={cat._id || cat.name}
              className={`service-card ${selectedCategory === cat.name ? "active-service-card" : ""}`}
              onClick={() => handleCategorySelect(cat.name)}
              style={{ cursor: "pointer" }}
            >
              <div className="icon">{cat.icon || "🛠️"}</div>
              <h3>{cat.name}</h3>
              <p>{cat.description || `Find trusted ${cat.name.toLowerCase()} specialists.`}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Verified Providers Section (Connected to MongoDB) */}
      <section className="providers-section" id="providers-section">
        <div className="section-header-wrap">
          <div>
            <h2>Verified Service Providers 🛡️</h2>
            <p className="section-text" style={{ marginBottom: 0 }}>
              Filter by price, rating, availability, and inspect full provider profiles
            </p>
          </div>

          {/* Category Filter Pills */}
          <div className="category-pills">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`category-pill ${selectedCategory === cat ? "active" : ""}`}
                onClick={() => handleCategorySelect(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Advanced Filtering Bar (SRS Feature 4) */}
        <div className="advanced-filters-bar">
          <div className="filter-field">
            <label>Min Price (৳)</label>
            <input
              type="number"
              min="0"
              placeholder="e.g. 300"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
            />
          </div>

          <div className="filter-field">
            <label>Max Price (৳)</label>
            <input
              type="number"
              min="0"
              placeholder="e.g. 1000"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
            />
          </div>

          <div className="filter-field">
            <label>Min Rating</label>
            <select
              value={minRating}
              onChange={(e) => {
                setMinRating(e.target.value);
                fetchProviders({ minRating: e.target.value });
              }}
            >
              <option value="0">All Ratings</option>
              <option value="3">3.0★ & above</option>
              <option value="4">4.0★ & above</option>
              <option value="4.5">4.5★ & above</option>
            </select>
          </div>

          <div className="filter-field">
            <label>Sort By</label>
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                fetchProviders({ sortBy: e.target.value });
              }}
            >
              <option value="">Default</option>
              <option value="rating_desc">Highest Rated</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="experience_desc">Most Experienced</option>
            </select>
          </div>

          <label className="filter-checkbox">
            <input
              type="checkbox"
              checked={availableOnly}
              onChange={(e) => {
                setAvailableOnly(e.target.checked);
                fetchProviders({ availableOnly: e.target.checked });
              }}
            />
            Available Only
          </label>

          <div className="filter-actions">
            <button type="button" className="btn-apply-filter" onClick={() => fetchProviders()}>
              Apply Filters
            </button>
            <button type="button" className="btn-clear-filter" onClick={handleResetFilters}>
              Reset
            </button>
          </div>
        </div>

        {loadingProviders ? (
          <div className="loading-state">
            <div className="spinner"></div>
            <p>Loading service providers from database...</p>
          </div>
        ) : providers.length === 0 ? (
          <div className="empty-providers-state">
            <div style={{ fontSize: "40px", marginBottom: "10px" }}>🔍</div>
            <h3>No service providers found</h3>
            <p>No providers matched your current search or filter criteria in MongoDB.</p>
            <button onClick={handleResetFilters} className="reset-btn">
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="providers-grid">
            {providers.map((p) => {
              const fullName = p.user?.fullName || "Service Professional";
              const reviewCount = p.reviewCount || 0;
              const rating = p.rating || 0;
              const isAvailable = p.isAvailable !== false;

              return (
                <div key={p._id} className="provider-card-home">
                  <div className="card-top">
                    <div className="provider-avatar-circle">
                      {fullName.charAt(0).toUpperCase()}
                    </div>
                    <div className="provider-title-info">
                      <h3>{fullName}</h3>
                      <div className="category-tag">{p.serviceCategory || "General Service"}</div>
                    </div>
                  </div>

                  <p className="provider-bio-text">
                    {p.bio || "Dedicated service provider focused on high quality work."}
                  </p>

                  <div className="provider-meta-row">
                    <div className="meta-item">
                      <span className="meta-label">Location:</span>
                      <span className="meta-val">📍 {p.location || "Dhaka"}</span>
                    </div>
                    <div className="meta-item">
                      <span className="meta-label">Experience:</span>
                      <span className="meta-val">💼 {p.experienceYears || 2} Years</span>
                    </div>
                  </div>

                  <div className="provider-rating-row">
                    <div className="rating-badge">
                      {reviewCount > 0 ? (
                        <>
                          ⭐ {rating.toFixed(1)}{" "}
                          <span className="review-count">({reviewCount} reviews)</span>
                        </>
                      ) : (
                        <span className="review-count">⭐ No reviews yet</span>
                      )}
                    </div>
                    <div className={`status-badge ${isAvailable ? "available" : "busy"}`}>
                      {isAvailable ? "🟢 Available" : "🔴 Busy"}
                    </div>
                  </div>

                  <div className="card-footer-row">
                    <div className="rate-info">
                      <span className="rate-amount">৳{p.hourlyRate || 500}</span>
                      <span className="rate-unit">/ hr</span>
                    </div>
                    <div className="card-actions-group">
                      <button
                        type="button"
                        className="btn-view-profile"
                        onClick={() => handleViewProviderProfile(p)}
                      >
                        View Profile
                      </button>
                      <button
                        className="btn-book-now"
                        onClick={() => handleBookProvider(p)}
                        disabled={!isAvailable}
                      >
                        {isAvailable ? "Book 📅" : "Busy"}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* How it works */}
      <section className="how" id="how">
        <h2>How It Works</h2>
        <div className="steps">
          <div className="step">
            <div>1</div>
            <h3>Search</h3>
            <p>Browse categories or search for specific local services.</p>
          </div>

          <div className="step">
            <div>2</div>
            <h3>Compare</h3>
            <p>Check ratings, hourly rates, verified status and reviews.</p>
          </div>

          <div className="step">
            <div>3</div>
            <h3>Book</h3>
            <p>Submit your service request directly to the provider.</p>
          </div>
        </div>
      </section>

      {/* Detailed Provider Profile Modal (SRS Feature 5) */}
      {selectedProviderProfile && (
        <div
          className="home-modal-overlay"
          onClick={() => setSelectedProviderProfile(null)}
        >
          <div className="home-modal" onClick={(e) => e.stopPropagation()}>
            <div className="home-modal-header">
              <div className="card-top" style={{ marginBottom: 0 }}>
                <div className="provider-avatar-circle">
                  {(selectedProviderProfile.user?.fullName || "P").charAt(0).toUpperCase()}
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: "20px", color: "#0f172a" }}>
                    {selectedProviderProfile.user?.fullName || "Service Professional"}
                  </h3>
                  <div style={{ display: "flex", gap: "8px", marginTop: "4px", alignItems: "center", flexWrap: "wrap" }}>
                    <span className="category-tag">{selectedProviderProfile.serviceCategory}</span>
                    {selectedProviderProfile.verificationStatus === "verified" && (
                      <span className="verified-pill">🛡️ Verified Provider</span>
                    )}
                    <span className={`status-badge ${selectedProviderProfile.isAvailable !== false ? "available" : "busy"}`}>
                      {selectedProviderProfile.isAvailable !== false ? "🟢 Available" : "🔴 Busy"}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="home-modal-close"
                onClick={() => setSelectedProviderProfile(null)}
                aria-label="Close provider profile"
              >
                ✕
              </button>
            </div>

            <div className="home-modal-body">
              <p className="home-modal-bio">
                {selectedProviderProfile.bio || "Experienced local service professional dedicated to quality work."}
              </p>

              <div className="home-modal-stats-grid">
                <div className="home-modal-stat">
                  <span>Hourly Rate</span>
                  <strong>৳{selectedProviderProfile.hourlyRate || 500}/hr</strong>
                </div>
                <div className="home-modal-stat">
                  <span>Service Area</span>
                  <strong>📍 {selectedProviderProfile.location || "Dhaka"}</strong>
                </div>
                <div className="home-modal-stat">
                  <span>Experience</span>
                  <strong>💼 {selectedProviderProfile.experienceYears || 2} Years</strong>
                </div>
                <div className="home-modal-stat">
                  <span>Completed Jobs</span>
                  <strong>✅ {selectedProviderProfile.completedJobsCount || 0}</strong>
                </div>
              </div>

              <div className="home-modal-reviews">
                <h4>
                  Customer Ratings & Reviews (
                  {selectedProviderProfile.reviewCount > 0
                    ? `⭐ ${selectedProviderProfile.rating?.toFixed(1)} · ${selectedProviderProfile.reviewCount}`
                    : "0"}
                  )
                </h4>

                {loadingProfileDetails ? (
                  <p style={{ color: "#64748b", fontSize: "14px" }}>Loading reviews from MongoDB...</p>
                ) : selectedProviderProfile.reviews && selectedProviderProfile.reviews.length > 0 ? (
                  <div className="home-reviews-list">
                    {selectedProviderProfile.reviews.map((rev, idx) => (
                      <div key={rev._id || idx} className="home-review-item">
                        <div className="home-review-head">
                          <strong>{rev.customerName}</strong>
                          <span style={{ color: "#d97706", fontWeight: "700" }}>
                            {"★".repeat(rev.rating)} ({rev.rating}/5)
                          </span>
                        </div>
                        <div className="home-review-service">
                          {rev.serviceTitle}
                          {rev.createdAt && ` · ${new Date(rev.createdAt).toLocaleDateString()}`}
                        </div>
                        {rev.comment && <p className="home-review-comment">"{rev.comment}"</p>}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p style={{ color: "#64748b", fontSize: "14px" }}>
                    No customer reviews submitted yet for this provider.
                  </p>
                )}
              </div>
            </div>

            <div className="home-modal-footer">
              <button
                type="button"
                className="btn-clear-filter"
                onClick={() => setSelectedProviderProfile(null)}
              >
                Close
              </button>
              <button
                type="button"
                className="btn-book-now"
                disabled={selectedProviderProfile.isAvailable === false}
                onClick={() => {
                  const target = selectedProviderProfile;
                  setSelectedProviderProfile(null);
                  handleBookProvider(target);
                }}
              >
                {selectedProviderProfile.isAvailable !== false ? "Request Service / Book 📅" : "Currently Busy"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Home;

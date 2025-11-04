import CompareFab from "../components/CompareFab";
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import PropertyCard from "../components/PropertyCard";
import CalculatorOptions from "../components/CalculatorOptions";
import StampDutyCalculator from "../components/StampDutyCalculator";
import MortgageCalculator from "../components/MortgageCalculator";
import RoiPredictor from "../components/RoiPredictor";
import {
  ChevronLeft,
  ChevronRight,
  MapPin,
  Bed,
  Bath,
  Square,
  Calendar,
  Phone,
  Mail,
  Car,
  Users,
  Award,
  Home as HomeIcon,
  Star,
  User,
  Building2
} from "lucide-react";

import { rtdb as db, auth } from "../firebase";
import {
  ref as dbRef,
  onValue,
  query,
  orderByChild,
  equalTo,
  push,
  set
} from "firebase/database";

const Home = () => {
  const navigate = useNavigate();

  const [showCalculators, setShowCalculators] = useState(false);
  const [activeCalculator, setActiveCalculator] = useState(null);
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedProperty, setSelectedProperty] = useState(null);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [showBooking, setShowBooking] = useState(false);
  const [bookingForm, setBookingForm] = useState({
    name: "",
    email: "",
    phone: "",
    date: "",
    time: "",
    message: ""
  });

  const formatPrice = (price) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(Number(price) || 0);

  useEffect(() => {
    const q = query(
      dbRef(db, "properties"),
      orderByChild("isActive"),
      equalTo(true)
    );
    const off = onValue(q, (snap) => {
      const v = snap.val() || {};
      const list = Object.entries(v).map(([id, p]) => ({
        id,
        ...p,
        imagesArr: p.images ? Object.values(p.images) : []
      }));
      list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      setProperties(list);
      setLoading(false);
    });
    return () => off();
  }, []);

  const openCalculators = (which) => {
    setShowCalculators(true);
    setActiveCalculator(which);
    setTimeout(() => {
      document.getElementById("calc-section")?.scrollIntoView({
        behavior: "smooth"
      });
    }, 0);
  };

  const handleBuyClick = () => navigate("/buyer");

  const handlePropertyClick = (p) => {
    setSelectedProperty({
      id: p.id,
      price: Number(p.price) || 0,
      address: p.address || "",
      beds: Number(p.beds) || 0,
      baths: Number(p.baths) || 0,
      cars: Number(p.cars) || 0,
      area: p.area || "",
      type: p.type || "",
      description: p.description || "",
      images: p.imagesArr || [],
      sellerId: p.sellerId || "",
      amenities: Array.isArray(p.amenities) ? p.amenities : []
    });
    setCurrentImageIndex(0);
    setShowBooking(false);
    setShowCalculators(false);
    setActiveCalculator(null);
  };

  const nextImage = () =>
    setCurrentImageIndex((prev) =>
      prev === selectedProperty.images.length - 1 ? 0 : prev + 1
    );

  const prevImage = () =>
    setCurrentImageIndex((prev) =>
      prev === 0 ? selectedProperty.images.length - 1 : prev - 1
    );

  const handleInputChange = (field, value) =>
    setBookingForm((prev) => ({ ...prev, [field]: value }));

  const handleBookingSubmit = async (e) => {
    e.preventDefault();
    const { name, email, phone, date, time } = bookingForm;
    if (!name || !email || !phone || !date || !time) {
      return alert("Please fill all required fields");
    }

    const payload = {
      ...bookingForm,
      sellerId: selectedProperty.sellerId || "",
      buyerId: auth.currentUser?.uid || null,
      propertyId: selectedProperty.id,
      createdAt: Date.now(),
      read: false
    };

    try {
      const propRef = dbRef(
        db,
        `appointmentsByProperty/${selectedProperty.id}`
      );
      const apptRef = push(propRef);
      const apptId = apptRef.key;
      await set(apptRef, payload);
      if (selectedProperty.sellerId) {
        await set(
          dbRef(
            db,
            `appointmentsBySeller/${selectedProperty.sellerId}/${apptId}`
          ),
          payload
        );
      }
      alert("Appointment request submitted successfully!");
      setShowBooking(false);
      setBookingForm({
        name: "",
        email: "",
        phone: "",
        date: "",
        time: "",
        message: ""
      });
    } catch (err) {
      console.error(err);
      alert("Failed to submit booking. Please try again.");
    }
  };

  if (selectedProperty) {
    return (
      <div className="min-h-screen bg-gray-50 animate-fadeIn">
        <style>{`
          .cmp-fab {
            position: static;
            right: auto;
            bottom: auto;
            background-color: #d32f2f;
            color: #ffffff;
            padding: 8px 16px;
            border-radius: 8px;
            box-shadow: none;
            transition: background-color 0.2s;
          }
          .cmp-fab:hover {
            background-color: #b71c1c;
          }
        `}</style>

        <div className="bg-white shadow-sm px-6 py-4">
          <div className="container mx-auto">
            <div className="flex items-center justify-between">
              <button
                onClick={() => setSelectedProperty(null)}
                className="group flex items-center gap-2 px-6 py-3 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-lg shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105 border-2 border-red-700"
              >
                <ChevronLeft className="w-5 h-5 transition-transform duration-300 group-hover:-translate-x-1" />
                <span>Back to Properties</span>
              </button>
              <div className="flex items-center">
                <CompareFab />
              </div>
            </div>
          </div>
        </div>

        <div className="container mx-auto px-6 py-8">
          <div className="grid lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2">
              <div className="relative bg-white rounded-xl shadow-lg overflow-hidden">
                <div className="relative h-96 lg:h-[500px]">
                  <img
                    src={
                      selectedProperty.images[currentImageIndex] ||
                      "https://via.placeholder.com/1200x700?text=No+Image"
                    }
                    alt="Property"
                    className="w-full h-full object-cover"
                  />
                  {selectedProperty.images.length > 1 && (
                    <>
                      <button
                        onClick={prevImage}
                        className="absolute left-4 top-1/2 -translate-y-1/2 bg-black/50 text-white p-2 rounded-full"
                      >
                        <ChevronLeft className="w-6 h-6" />
                      </button>
                      <button
                        onClick={nextImage}
                        className="absolute right-4 top-1/2 -translate-y-1/2 bg-black/50 text-white p-2 rounded-full"
                      >
                        <ChevronRight className="w-6 h-6" />
                      </button>
                    </>
                  )}
                  <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex space-x-2">
                    {selectedProperty.images.map((_, i) => (
                      <button
                        key={i}
                        onClick={() => setCurrentImageIndex(i)}
                        className={`w-3 h-3 rounded-full ${
                          i === currentImageIndex ? "bg-white" : "bg-white/50"
                        }`}
                      />
                    ))}
                  </div>
                </div>
                {selectedProperty.images.length > 1 && (
                  <div className="p-4 flex space-x-3 overflow-x-auto">
                    {selectedProperty.images.map((img, i) => (
                      <button
                        key={i}
                        onClick={() => setCurrentImageIndex(i)}
                        className={`flex-shrink-0 w-20 h-16 rounded-lg overflow-hidden border-2 ${
                          i === currentImageIndex
                            ? "border-red-500"
                            : "border-transparent"
                        }`}
                      >
                        <img
                          src={img}
                          alt={`thumb-${i}`}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div>
              <div className="bg-white rounded-xl shadow-lg p-6 sticky top-8">
                <div className="mb-6">
                  <div className="text-3xl font-bold text-gray-800 mb-2">
                    {formatPrice(selectedProperty.price)}
                  </div>
                  <div className="flex items-center text-gray-600 mb-4">
                    <MapPin className="w-4 h-4 mr-2" />
                    {selectedProperty.address}
                  </div>
                  <div className="text-lg font-semibold text-red-600 mb-4">
                    {selectedProperty.type}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 mb-6 p-4 bg-gray-50 rounded-lg">
                  <div className="text-center">
                    <Bed className="w-6 h-6 mx-auto mb-2 text-red-600" />
                    <div className="text-lg font-semibold">
                      {selectedProperty.beds}
                    </div>
                    <div className="text-sm text-gray-600">Bedrooms</div>
                  </div>
                  <div className="text-center">
                    <Bath className="w-6 h-6 mx-auto mb-2 text-red-600" />
                    <div className="text-lg font-semibold">
                      {selectedProperty.baths}
                    </div>
                    <div className="text-sm text-gray-600">Bathrooms</div>
                  </div>
                  <div className="text-center">
                    <Car className="w-6 h-6 mx-auto mb-2 text-red-600" />
                    <div className="text-lg font-semibold">
                      {selectedProperty.cars}
                    </div>
                    <div className="text-sm text-gray-600">Car Spaces</div>
                  </div>
                  <div className="text-center">
                    <Square className="w-6 h-6 mx-auto mb-2 text-red-600" />
                    <div className="text-lg font-semibold">
                      {selectedProperty.area}
                    </div>
                    <div className="text-xs text-gray-600">Area</div>
                  </div>
                </div>

                {Array.isArray(selectedProperty.amenities) &&
                  selectedProperty.amenities.length > 0 && (
                    <div className="amenities-wrap">
                      <h4 className="amenities-title">Amenities</h4>
                      <div className="amenities-tags">
                        {selectedProperty.amenities.map((a) => (
                          <span key={a} className="amenity-tag">
                            {a}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                <div className="mb-6">
                  <h3 className="text-lg font-semibold mb-3">Description</h3>
                  <p className="text-gray-600">
                    {selectedProperty.description}
                  </p>
                </div>

                {!showBooking ? (
                  <button
                    onClick={() => setShowBooking(true)}
                    className="w-full bg-red-600 text-white py-3 px-6 rounded-lg hover:bg-red-700 font-semibold flex items-center justify-center"
                  >
                    <Calendar className="w-5 h-5 mr-2" /> Book Appointment
                  </button>
                ) : (
                  <div>
                    <h3 className="text-lg font-semibold mb-4 flex items-center">
                      <Calendar className="w-5 h-5 mr-2 text-red-600" />
                      Book Viewing Appointment
                    </h3>
                    <div className="space-y-4">
                      <input
                        className="w-full p-3 border rounded-lg"
                        placeholder="Full Name *"
                        value={bookingForm.name}
                        onChange={(e) =>
                          handleInputChange("name", e.target.value)
                        }
                      />
                      <input
                        className="w-full p-3 border rounded-lg"
                        placeholder="Email Address *"
                        type="email"
                        value={bookingForm.email}
                        onChange={(e) =>
                          handleInputChange("email", e.target.value)
                        }
                      />
                      <input
                        className="w-full p-3 border rounded-lg"
                        placeholder="Phone Number *"
                        value={bookingForm.phone}
                        onChange={(e) =>
                          handleInputChange("phone", e.target.value)
                        }
                      />
                      <div className="grid grid-cols-2 gap-3">
                        <input
                          className="w-full p-3 border rounded-lg"
                          type="date"
                          value={bookingForm.date}
                          onChange={(e) =>
                            handleInputChange("date", e.target.value)
                          }
                        />
                        <select
                          className="w-full p-3 border rounded-lg"
                          value={bookingForm.time}
                          onChange={(e) =>
                            handleInputChange("time", e.target.value)
                          }
                        >
                          <option value="">Select Time</option>
                          <option value="09:00">9:00 AM</option>
                          <option value="10:00">10:00 AM</option>
                          <option value="11:00">11:00 AM</option>
                          <option value="14:00">2:00 PM</option>
                          <option value="15:00">3:00 PM</option>
                          <option value="16:00">4:00 PM</option>
                        </select>
                      </div>
                      <textarea
                        className="w-full p-3 border rounded-lg"
                        rows="3"
                        placeholder="Additional Message (Optional)"
                        value={bookingForm.message}
                        onChange={(e) =>
                          handleInputChange("message", e.target.value)
                        }
                      />
                      <div className="flex space-x-3">
                        <button
                          onClick={() => setShowBooking(false)}
                          className="flex-1 bg-gray-200 text-gray-700 py-3 rounded-lg"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={handleBookingSubmit}
                          className="flex-1 bg-red-600 text-white py-3 rounded-lg hover:bg-red-700"
                        >
                          Book Now
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <div className="mt-6 pt-6 border-t">
                  <div className="flex items-center space-x-4 text-sm text-gray-600">
                    <div className="flex items-center">
                      <Phone className="w-4 h-4 mr-1" />
                      +91 9876543210
                    </div>
                    <div className="flex items-center">
                      <Mail className="w-4 h-4 mr-1" />
                      info@propintel.com
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <div
        className="buy-rent-sold animate-fadeInUp"
        style={{ marginTop: 12 }}
      >
        <button
          className="px-4 py-2"
          onClick={handleBuyClick}
          style={{
            textDecoration: "none",
            color: "#555",
            fontWeight: "500",
            fontSize: "14px",
            padding: "8px 16px",
            borderRadius: "6px",
            border: "1px solid transparent",
            backgroundColor: "#f8f9fa",
            transition: "all 0.2s ease",
            whiteSpace: "nowrap",
            position: "relative",
            overflow: "hidden",
            cursor: "pointer"
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.color = "#d50000";
            e.currentTarget.style.borderColor = "#d50000";
            e.currentTarget.style.backgroundColor = "#fff";
            e.currentTarget.style.transform = "translateY(-1px)";
            e.currentTarget.style.boxShadow =
              "0 2px 8px rgba(213,0,0,0.15)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.color = "#555";
            e.currentTarget.style.borderColor = "transparent";
            e.currentTarget.style.backgroundColor = "#f8f9fa";
            e.currentTarget.style.transform = "translateY(0)";
            e.currentTarget.style.boxShadow = "none";
          }}
        >
          Buy
        </button>

        <>
          <style>
            {`
              @keyframes slideInUp {
                from {
                  opacity: 0;
                  transform: translateY(20px);
                }
                to {
                  opacity: 1;
                  transform: translateY(0);
                }
              }
              
              @keyframes slideOutDown {
                from {
                  opacity: 1;
                  transform: translateY(0);
                }
                to {
                  opacity: 0;
                  transform: translateY(20px);
                }
              }
              
              .animate-slideInUp {
                animation: slideInUp 0.3s ease-out forwards;
              }
              
              .animate-slideOutDown {
                animation: slideOutDown 0.3s ease-out forwards;
              }
            `}
          </style>

          <button
            className="px-4 py-2"
            onClick={() => {
              if (showCalculators && activeCalculator === null) {
                const calcSection = document.getElementById("calc-section");
                if (calcSection) {
                  const calcDiv =
                    calcSection.querySelector(".calculator-section");
                  if (calcDiv) {
                    calcDiv.classList.remove("animate-slideInUp");
                    calcDiv.classList.add("animate-slideOutDown");
                    setTimeout(() => {
                      setShowCalculators(false);
                    }, 300);
                  }
                }
              } else {
                setShowCalculators(true);
                setActiveCalculator(null);
              }
            }}
            style={{
              textDecoration: "none",
              color: "#555",
              fontWeight: "500",
              fontSize: "14px",
              padding: "8px 16px",
              borderRadius: "6px",
              border: "1px solid transparent",
              backgroundColor: "#f8f9fa",
              transition: "all 0.2s ease",
              whiteSpace: "nowrap",
              position: "relative",
              overflow: "hidden",
              cursor: "pointer"
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = "#d50000";
              e.currentTarget.style.borderColor = "#d50000";
              e.currentTarget.style.backgroundColor = "#fff";
              e.currentTarget.style.transform = "translateY(-1px)";
              e.currentTarget.style.boxShadow =
                "0 2px 8px rgba(213,0,0,0.15)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = "#555";
              e.currentTarget.style.borderColor = "transparent";
              e.currentTarget.style.backgroundColor = "#f8f9fa";
              e.currentTarget.style.transform = "translateY(0)";
              e.currentTarget.style.boxShadow = "none";
            }}
          >
            All Calculators
          </button>

          <button
            className="px-4 py-2"
            onClick={() => openCalculators("roi")}
            style={{
              textDecoration: "none",
              color: "#555",
              fontWeight: "500",
              fontSize: "14px",
              padding: "8px 16px",
              borderRadius: "6px",
              border: "1px solid transparent",
              backgroundColor: "#f8f9fa",
              transition: "all 0.2s ease",
              whiteSpace: "nowrap",
              position: "relative",
              overflow: "hidden",
              cursor: "pointer"
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = "#d50000";
              e.currentTarget.style.borderColor = "#d50000";
              e.currentTarget.style.backgroundColor = "#fff";
              e.currentTarget.style.transform = "translateY(-1px)";
              e.currentTarget.style.boxShadow =
                "0 2px 8px rgba(213,0,0,0.15)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = "#555";
              e.currentTarget.style.borderColor = "transparent";
              e.currentTarget.style.backgroundColor = "#f8f9fa";
              e.currentTarget.style.transform = "translateY(0)";
              e.currentTarget.style.boxShadow = "none";
            }}
          >
            ROI Predictor
          </button>
        </>
      </div>

      <div id="calc-section">
        {showCalculators && (
          <div
            className="calculator-section animate-slideInUp"
            style={{ marginTop: "2rem" }}
          >
            {activeCalculator === null ? (
              <>
                <h2>Property Calculators</h2>
                <div className="grid grid-cols-3 gap-4 mt-4">
                  <button
                    onClick={() => setActiveCalculator("stampDuty")}
                    className="py-2 px-4 bg-gray-200 rounded hover:bg-gray-300"
                  >
                    Stamp Duty
                  </button>
                  <button
                    onClick={() => setActiveCalculator("mortgage")}
                    className="py-2 px-4 bg-gray-200 rounded hover:bg-gray-300"
                  >
                    Mortgage
                  </button>
                  <button
                    onClick={() => setActiveCalculator("roi")}
                    className="py-2 px-4 bg-gray-200 rounded hover:bg-gray-300"
                  >
                    ROI Predictor
                  </button>
                </div>
                <div className="mt-6">
                  <CalculatorOptions />
                </div>
              </>
            ) : (
              <div>
                <button
                  onClick={() => setActiveCalculator(null)}
                  className="mb-4 px-4 py-2 bg-gray-200 rounded hover:bg-gray-300"
                >
                  ← Back to Calculators
                </button>
                {activeCalculator === "stampDuty" && <StampDutyCalculator />}
                {activeCalculator === "mortgage" && <MortgageCalculator />}
                {activeCalculator === "roi" && <RoiPredictor />}
              </div>
            )}
          </div>
        )}
      </div>

      <div
        className="featured animate-fadeInUp"
        style={{ marginTop: "2rem", paddingBottom: "2rem" }}
      >
        <div
          className="featured-header"
          style={{ display: "flex", justifyContent: "space-between" }}
        >
          <h2>Featured Properties</h2>
        </div>

        {loading ? (
          <div style={{ padding: 24 }}>Loading properties…</div>
        ) : properties.length === 0 ? (
          <div style={{ padding: 24, color: "#6b7280" }}>
            No active properties yet.
          </div>
        ) : (
          <div className="property-grid grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {properties.slice(0, 6).map((p) => (
              <div
                key={p.id}
                onClick={() => handlePropertyClick(p)}
                className="cursor-pointer"
              >
                <PropertyCard
                  id={p.id}
                  price={Number(p.price) || 0}
                  address={p.address}
                  beds={Number(p.beds) || 0}
                  baths={Number(p.baths) || 0}
                  cars={Number(p.cars) || 0}
                  area={p.area}
                  type={p.type}
                  image={
                    p.imagesArr?.[0] ||
                    "https://via.placeholder.com/800x500?text=No+Image"
                  }
                  amenities={p.amenities}
                />
              </div>
            ))}
          </div>
        )}
      </div>

  <div className="container mx-auto px-6">
      {/* Hero Section - Simplified for demo */}
      <div className="py-8">
        <h1 className="text-4xl font-bold text-gray-800 mb-4">Welcome to PropIntel</h1>
        <p className="text-gray-600">Your trusted partner in real estate excellence.</p>
      </div>

      {/* About PropIntel Section */}
      <div className="bg-gradient-to-br from-gray-50 to-white py-20 mt-4 rounded-3xl">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-12">
            <div className="flex items-center justify-center mb-4">
              <HomeIcon className="w-8 h-8 text-red-600 mr-3" />
              <h2 className="text-4xl font-bold text-gray-800">
                About PropIntel
              </h2>
            </div>
            <p className="text-xl text-gray-600 max-w-3xl mx-auto">
              Your trusted partner in real estate excellence.
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 mb-16">
            <div className="text-center p-6 bg-white rounded-xl shadow-lg transform hover:scale-105 transition-all duration-300">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Users className="w-8 h-8 text-red-600" />
              </div>
              <div className="text-3xl font-bold text-gray-800 mb-2">
                10,000+
              </div>
              <div className="text-gray-600">Happy Clients</div>
            </div>

            <div className="text-center p-6 bg-white rounded-xl shadow-lg transform hover:scale-105 transition-all duration-300">
              <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <HomeIcon className="w-8 h-8 text-blue-600" />
              </div>
              <div className="text-3xl font-bold text-gray-800 mb-2">
                25,000+
              </div>
              <div className="text-gray-600">Properties Sold</div>
            </div>

            <div className="text-center p-6 bg-white rounded-xl shadow-lg transform hover:scale-105 transition-all duration-300">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Award className="w-8 h-8 text-green-600" />
              </div>
              <div className="text-3xl font-bold text-gray-800 mb-2">15+</div>
              <div className="text-gray-600">Years Experience</div>
            </div>

            <div className="text-center p-6 bg-white rounded-xl shadow-lg transform hover:scale-105 transition-all duration-300">
              <div className="w-16 h-16 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Star className="w-8 h-8 text-yellow-600" />
              </div>
              <div className="text-3xl font-bold text-gray-800 mb-2">
                4.9/5
              </div>
              <div className="text-gray-600">Client Rating</div>
            </div>
          </div>

        <div className="text-center mb-16">
            <div className="flex items-center justify-center mb-6">
              <Building2 className="w-10 h-10 text-blue-600 mr-3" />
              <h2 className="text-4xl font-bold text-gray-800">
                Legend Enterprises
              </h2>
            </div>
            <p className="text-xl text-gray-600 max-w-3xl mx-auto leading-relaxed">
              Building trust through excellence in real estate services since decades.
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 mb-16">
            <div className="text-center p-6 bg-white rounded-xl shadow-lg transform hover:scale-105 transition-all duration-300">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Mail className="w-8 h-8 text-red-600" />
              </div>
              <h3 className="font-bold text-gray-800 mb-2 text-lg">Email Us</h3>
              <a
                href="mailto:legend9ent@gmail.com"
                className="text-blue-600 hover:text-blue-700 hover:underline break-all text-sm font-medium transition-colors"
              >
                legend9ent@gmail.com
              </a>
            </div>

            <div className="text-center p-6 bg-white rounded-xl shadow-lg transform hover:scale-105 transition-all duration-300">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Phone className="w-8 h-8 text-green-600" />
              </div>
              <h3 className="font-bold text-gray-800 mb-2 text-lg">Call Us</h3>
              <a
                href="tel:9820502757"
                className="text-xl font-bold text-gray-800 hover:text-green-600 transition-colors"
              >
                9820502757
              </a>
            </div>

            <div className="text-center p-6 bg-white rounded-xl shadow-lg transform hover:scale-105 transition-all duration-300">
              <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <User className="w-8 h-8 text-blue-600" />
              </div>
              <h3 className="font-bold text-gray-800 mb-2 text-lg">Proprietor</h3>
              <p className="text-gray-700 font-semibold">Mr. Iqbal Punjabi</p>
            </div>

            <div className="text-center p-6 bg-white rounded-xl shadow-lg transform hover:scale-105 transition-all duration-300">
              <div className="w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <MapPin className="w-8 h-8 text-purple-600" />
              </div>
              <h3 className="font-bold text-gray-800 mb-2 text-lg">Location</h3>
              <p className="text-gray-600 font-medium">Ghatkopar West</p>
              <p className="text-gray-500 text-sm">Mumbai</p>
            </div>
          </div>

              </div>
              </div>
            </div>
          </div>

  );
};

export default Home;
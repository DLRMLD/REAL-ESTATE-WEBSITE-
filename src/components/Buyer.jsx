import CompareFab from "./CompareFab";
import PropertyCard from "../components/PropertyCard";
// src/pages/Buyer.jsx
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  MapPin, Bed, Bath, Car, Square, Search, ChevronLeft, ChevronRight,
  Home as HomeIcon, Calendar, Phone, Mail
} from "lucide-react";
import "./Buyer.css";

import { rtdb as db, auth } from "../firebase";
import { ref as dbRef, onValue, query, orderByChild, equalTo, push, set } from "firebase/database";

// --- Compare Helper Functions ---
function getCompare() { try { return JSON.parse(localStorage.getItem("compareProps") || "[]"); } catch { return []; } }
function saveCompare(arr) { localStorage.setItem("compareProps", JSON.stringify(arr)); }

const Buyer = () => {
  const navigate = useNavigate();
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);

  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [priceRange, setPriceRange] = useState("all");
  const [bedroomFilter, setBedroomFilter] = useState("all");

  const [selectedProperty, setSelectedProperty] = useState(null);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  const [showBooking, setShowBooking] = useState(false);
  const [bookingForm, setBookingForm] = useState({ name:"", email:"", phone:"", date:"", time:"", message:"" });

  // --- State for the comparison list ---
  const [compareList, setCompareList] = useState(getCompare());

  // Function to add or remove a property from the comparison list
  const toggleCompare = (propId) => {
    if (!propId) return;
    let arr = getCompare();
    const isSelected = arr.includes(propId);

    if (isSelected) {
      arr = arr.filter((id) => id !== propId);
    } else {
      if (!arr.includes(propId)) arr.push(propId);
      arr = arr.slice(-4);
    }

    saveCompare(arr);
    setCompareList(arr);

    try {
      window.dispatchEvent(new StorageEvent("storage", { key: "compareProps", newValue: JSON.stringify(arr) }));
    } catch { }
  };

  // load active properties
  useEffect(() => {
    const q = query(dbRef(db, "properties"), orderByChild("isActive"), equalTo(true));
    const off = onValue(q, (snap) => {
      const v = snap.val() || {};
      const list = Object.entries(v).map(([id, p]) => ({
        id, ...p, imagesArr: p.images ? Object.values(p.images) : []
      }));
      list.sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
      setProperties(list);
      setLoading(false);
    });
    return () => off();
  }, []);

  const filtered = properties.filter((p) => {
    const title = (p.title || "").toLowerCase();
    const addr = (p.address || "").toLowerCase();
    const matchesSearch = title.includes(searchTerm.toLowerCase()) || addr.includes(searchTerm.toLowerCase());
    const matchesType = filterType === "all" || (p.type || "").toLowerCase() === filterType.toLowerCase();

    const beds = Number(p.beds) || 0;
    const matchesBed =
      bedroomFilter === "all" ||
      (bedroomFilter === "1" && beds === 1) ||
      (bedroomFilter === "2" && beds === 2) ||
      (bedroomFilter === "3" && beds === 3) ||
      (bedroomFilter === "4+" && beds >= 4);

    const price = Number(p.price) || 0;
    let matchesPrice = true;
    if (priceRange !== "all") {
      switch (priceRange) {
        case "under-50l":   matchesPrice = price < 5000000; break;
        case "50l-1cr":     matchesPrice = price >= 5000000 && price < 10000000; break;
        case "1cr-2cr":     matchesPrice = price >= 10000000 && price < 20000000; break;
        case "over-2cr":    matchesPrice = price >= 20000000; break;
        default: matchesPrice = true;
      }
    }
    return matchesSearch && matchesType && matchesBed && matchesPrice;
  });

  const formatPrice = (price) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(Number(price) || 0);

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
  };

  const nextImage = () =>
    setCurrentImageIndex((prev) => (prev === selectedProperty.images.length - 1 ? 0 : prev + 1));
  const prevImage = () =>
    setCurrentImageIndex((prev) => (prev === 0 ? selectedProperty.images.length - 1 : prev - 1));

  const handleInputChange = (field, value) =>
    setBookingForm((prev) => ({ ...prev, [field]: value }));

  const handleBookingSubmit = async (e) => {
    e.preventDefault();
    const { name, email, phone, date, time, message } = bookingForm;
    if (!name || !email || !phone || !date || !time) {
      return alert("Please fill all required fields");
    }

    const payload = {
      sellerId: selectedProperty.sellerId || "",
      buyerId: auth.currentUser?.uid || null,
      fullName: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      date,
      time,
      message: message?.trim() || "",
      propertyId: selectedProperty.id,
      createdAt: Date.now(),
      read: false
    };

    try {
      const propRef = dbRef(db, `appointmentsByProperty/${selectedProperty.id}`);
      const apptRef = push(propRef);
      const apptId = apptRef.key;
      await set(apptRef, payload);
      if (selectedProperty.sellerId) {
        await set(dbRef(db, `appointmentsBySeller/${selectedProperty.sellerId}/${apptId}`), payload);
      }
      alert("Appointment request submitted successfully!");
      setShowBooking(false);
      setBookingForm({ name: "", email: "", phone: "", date: "", time: "", message: "" });
    } catch (err) {
      console.error(err);
      alert("Failed to submit booking. Please try again.");
    }
  };

  if (loading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p className="loading-text">Loading properties...</p>
      </div>
    );
  }

  // Detail view - EXACTLY LIKE HOME.JSX
  if (selectedProperty) {
    return (
      <div className="min-h-screen bg-gray-50 animate-fadeIn">
        
        {/* CSS for CompareFab as header button */}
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
            {/* Images Column */}
            <div className="lg:col-span-2">
              <div className="relative bg-white rounded-xl shadow-lg overflow-hidden">
                <div className="relative h-96 lg:h-[500px]">
                  <img
                    src={selectedProperty.images[currentImageIndex] || "https://via.placeholder.com/1200x700?text=No+Image"}
                    alt="Property"
                    className="w-full h-full object-cover"
                  />
                  {selectedProperty.images.length > 1 && (
                    <>
                      <button onClick={prevImage} className="absolute left-4 top-1/2 -translate-y-1/2 bg-black/50 text-white p-2 rounded-full"><ChevronLeft className="w-6 h-6" /></button>
                      <button onClick={nextImage} className="absolute right-4 top-1/2 -translate-y-1/2 bg-black/50 text-white p-2 rounded-full"><ChevronRight className="w-6 h-6" /></button>
                    </>
                  )}
                  <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex space-x-2">
                    {selectedProperty.images.map((_, i) => (
                      <button
                        key={i}
                        onClick={() => setCurrentImageIndex(i)}
                        className={`w-3 h-3 rounded-full ${i === currentImageIndex ? "bg-white" : "bg-white/50"}`}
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
                        className={`flex-shrink-0 w-20 h-16 rounded-lg overflow-hidden border-2 ${i === currentImageIndex ? "border-red-500" : "border-transparent"}`}
                      >
                        <img src={img} alt={`thumb-${i}`} className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Details & Booking Column */}
            <div>
              <div className="bg-white rounded-xl shadow-lg p-6 sticky top-8">
                <div className="mb-6">
                  <div className="text-3xl font-bold text-gray-800 mb-2">
                    {formatPrice(selectedProperty.price)}
                  </div>
                  <div className="flex items-center text-gray-600 mb-4">
                    <MapPin className="w-4 h-4 mr-2" />{selectedProperty.address}
                  </div>
                  <div className="text-lg font-semibold text-red-600 mb-4">{selectedProperty.type}</div>
                </div>

                <div className="grid grid-cols-2 gap-4 mb-6 p-4 bg-gray-50 rounded-lg">
                  <div className="text-center"><Bed className="w-6 h-6 mx-auto mb-2 text-red-600" /><div className="text-lg font-semibold">{selectedProperty.beds}</div><div className="text-sm text-gray-600">Bedrooms</div></div>
                  <div className="text-center"><Bath className="w-6 h-6 mx-auto mb-2 text-red-600" /><div className="text-lg font-semibold">{selectedProperty.baths}</div><div className="text-sm text-gray-600">Bathrooms</div></div>
                  <div className="text-center"><Car className="w-6 h-6 mx-auto mb-2 text-red-600" /><div className="text-lg font-semibold">{selectedProperty.cars}</div><div className="text-sm text-gray-600">Car Spaces</div></div>
                  <div className="text-center"><Square className="w-6 h-6 mx-auto mb-2 text-red-600" /><div className="text-lg font-semibold">{selectedProperty.area}</div><div className="text-xs text-gray-600">Area</div></div>
                </div>
              
                {/* amenities */}
                {Array.isArray(selectedProperty.amenities) && selectedProperty.amenities.length > 0 && (
                  <div className="mb-6">
                    <h4 className="text-lg font-semibold mb-3">Amenities</h4>
                    <div className="flex flex-wrap gap-2">
                      {selectedProperty.amenities.map((a) => (
                        <span key={a} className="px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-sm">{a}</span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mb-6">
                  <h3 className="text-lg font-semibold mb-3">Description</h3>
                  <p className="text-gray-600">{selectedProperty.description}</p>
                </div>

                {!showBooking ? (
                  <button onClick={() => setShowBooking(true)} className="w-full bg-red-600 text-white py-3 px-6 rounded-lg hover:bg-red-700 font-semibold flex items-center justify-center">
                    <Calendar className="w-5 h-5 mr-2" /> Book Appointment
                  </button>
                ) : (
                  <div>
                    <h3 className="text-lg font-semibold mb-4 flex items-center">
                      <Calendar className="w-5 h-5 mr-2 text-red-600" />Book Viewing Appointment
                    </h3>
                    <div className="space-y-4">
                      <input className="w-full p-3 border rounded-lg" placeholder="Full Name *" value={bookingForm.name} onChange={(e) => handleInputChange("name", e.target.value)} />
                      <input className="w-full p-3 border rounded-lg" placeholder="Email Address *" type="email" value={bookingForm.email} onChange={(e) => handleInputChange("email", e.target.value)} />
                      <input className="w-full p-3 border rounded-lg" placeholder="Phone Number *" value={bookingForm.phone} onChange={(e) => handleInputChange("phone", e.target.value)} />
                      <div className="grid grid-cols-2 gap-3">
                        <input className="w-full p-3 border rounded-lg" type="date" value={bookingForm.date} onChange={(e) => handleInputChange("date", e.target.value)} />
                        <select className="w-full p-3 border rounded-lg" value={bookingForm.time} onChange={(e) => handleInputChange("time", e.target.value)}>
                          <option value="">Select Time</option>
                          <option value="09:00">9:00 AM</option>
                          <option value="10:00">10:00 AM</option>
                          <option value="11:00">11:00 AM</option>
                          <option value="14:00">2:00 PM</option>
                          <option value="15:00">3:00 PM</option>
                          <option value="16:00">4:00 PM</option>
                        </select>
                      </div>
                      <textarea className="w-full p-3 border rounded-lg" rows="3" placeholder="Additional Message (Optional)" value={bookingForm.message} onChange={(e) => handleInputChange("message", e.target.value)} />
                      <div className="flex space-x-3">
                        <button onClick={() => setShowBooking(false)} className="flex-1 bg-gray-200 text-gray-700 py-3 rounded-lg">Cancel</button>
                        <button onClick={handleBookingSubmit} className="flex-1 bg-red-600 text-white py-3 rounded-lg hover:bg-red-700">Book Now</button>
                      </div>
                    </div>
                  </div>
                )}
                <div className="mt-6 pt-6 border-t">
                  <div className="flex items-center space-x-4 text-sm text-gray-600">
                    <div className="flex items-center"><Phone className="w-4 h-4 mr-1" />+91 9876543210</div>
                    <div className="flex items-center"><Mail className="w-4 h-4 mr-1" />info@propintel.com</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // MAIN LISTING VIEW
  return (
    <div className="buyer-container animate-fadeIn">
      {/* header */}
      <div className="buyer-header">
        <div className="container">
          <button onClick={() => navigate('/')} className="back-button">
            <ChevronLeft className="w-5 h-5" /> Back to Home
          </button>
        </div>
      </div>

      {/* filters */}
      <div className="filters-container animate-slideInUp">
        <div className="filters-grid">
          <div className="filter-group">
            <label className="filter-label">Search Properties</label>
            <div className="search-input-wrapper">
              <Search className="search-icon" />
              <input className="search-input" placeholder="Search by location, title, or type..." value={searchTerm} onChange={(e)=>setSearchTerm(e.target.value)} />
            </div>
          </div>
          <div className="filter-group">
            <label className="filter-label">Property Type</label>
            <select value={filterType} onChange={(e)=>setFilterType(e.target.value)} className="filter-select">
              <option value="all">Any Type</option>
              <option value="house">House</option>
              <option value="apartment">Apartment</option>
              <option value="villa">Villa</option>
              <option value="penthouse">Penthouse</option>
              <option value="townhouse">Townhouse</option>
              <option value="loft">Loft</option>
            </select>
          </div>
          <div className="filter-group">
            <label className="filter-label">Bedrooms</label>
            <select value={bedroomFilter} onChange={(e)=>setBedroomFilter(e.target.value)} className="filter-select">
              <option value="all">Any Bedrooms</option>
              <option value="1">1 Bedroom</option>
              <option value="2">2 Bedrooms</option>
              <option value="3">3 Bedrooms</option>
              <option value="4+">4+ Bedrooms</option>
            </select>
          </div>
          <div className="filter-group">
            <label className="filter-label">Price Range</label>
            <select value={priceRange} onChange={(e)=>setPriceRange(e.target.value)} className="filter-select">
              <option value="all">Any Price</option>
              <option value="under-50l">Under ₹50 Lakhs</option>
              <option value="50l-1cr">₹50 Lakhs - ₹1 Crore</option>
              <option value="1cr-2cr">₹1 Crore - ₹2 Crores</option>
              <option value="over-2cr">Over ₹2 Crores</option>
            </select>
          </div>
        </div>
      </div>

      {/* count */}
      <div className="results-info animate-slideInUp">
        <p className="results-count">{filtered.length} Available Properties</p>
      </div>

      {/* grid - EXACTLY LIKE HOME.JSX */}
      <div className="container mx-auto px-6">
        {filtered.length > 0 ? (
          <div className="property-grid grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((p, index) => (
              <div key={p.id} onClick={() => handlePropertyClick(p)} className="cursor-pointer">
                <PropertyCard
                  id={p.id}
                  price={Number(p.price) || 0}
                  address={p.address}
                  beds={Number(p.beds) || 0}
                  baths={Number(p.baths) || 0}
                  cars={Number(p.cars) || 0}
                  area={p.area}
                  type={p.type}
                  image={p.imagesArr?.[0] || "https://via.placeholder.com/800x500?text=No+Image"}
                  amenities={p.amenities}
                />
              </div>
            ))}
          </div>
        ) : (
          <div className="no-results">
            <HomeIcon className="no-results-icon" />
            <h3 className="no-results-title">No Properties Found</h3>
            <p className="no-results-message">Try adjusting your search criteria.</p>
          </div>
        )}
      </div>
      
      <CompareFab />
    </div>
  );
};

export default Buyer;
import React, { useState, useEffect, useMemo } from "react";
import { useTravelContext } from "../contexts/TravelContext";
import {
  MapPin, Calendar, Users, Plane, Train, Bus, Cloud, Sun, CloudRain,
  Sparkles, Wallet, TrendingUp, AlertTriangle, Coffee, Map, Clock, 
  CheckCircle, Circle, ArrowRight, Crosshair, HelpCircle, Utensils, HeartPulse, Building
} from "lucide-react";
import { Card, CardContent } from "./ui/card";
import { Button } from "./ui/button";
import { Progress } from "./ui/progress";

export function TripOverview() {
  const { state, updateState } = useTravelContext();
  const [coords, setCoords] = useState<{lat: number, lon: number} | null>(null);
  const [weather, setWeather] = useState<any>(null);
  const [localPlaces, setLocalPlaces] = useState<any[]>([]);
  const [loadingLocal, setLoadingLocal] = useState(false);

  // Quick Action Dispatcher
  const handleQuickAction = (prompt: string) => {
    // We dispatch a custom event that AIChat or similar can listen to,
    // or just open the chat window manually.
    window.dispatchEvent(new CustomEvent("openAIChat", { detail: { prompt } }));
    // If there's a floating chat component, usually it listens to a state or event.
    // We can also just alert for demonstration if it's not wired.
  };

  // 1 & 8. Fetch Coordinates, Extended Weather, and Local Discovery
  useEffect(() => {
    let isMounted = true;
    const fetchDestinationData = async () => {
      if (!state.destination) return;
      try {
        // Fetch Coords via Nominatim (Force English)
        const geoRes = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(state.destination)}&format=json&limit=1&accept-language=en`);
        const geoData = await geoRes.json();
        if (geoData && geoData.length > 0 && isMounted) {
          const lat = parseFloat(geoData[0].lat);
          const lon = parseFloat(geoData[0].lon);
          setCoords({ lat, lon });

          // Fetch Extended Weather via OpenMeteo
          const weatherRes = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,precipitation,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto`);
          const weatherData = await weatherRes.json();
          if (isMounted) setWeather(weatherData);

          // Fetch Local Discovery via Overpass API (Free)
          setLoadingLocal(true);
          const query = `[out:json];(node["tourism"="attraction"](around:2000,${lat},${lon});node["amenity"="restaurant"](around:2000,${lat},${lon});node["amenity"="hospital"](around:5000,${lat},${lon});node["amenity"="atm"](around:2000,${lat},${lon}););out 15;`;
          const overpassRes = await fetch(`https://overpass-api.de/api/interpreter`, {
            method: "POST",
            body: query
          });
          const overpassData = await overpassRes.json();
          if (isMounted) {
            setLocalPlaces(overpassData.elements || []);
            setLoadingLocal(false);
          }
        }
      } catch (err) {
        console.error("Failed to fetch destination APIs:", err);
        if (isMounted) setLoadingLocal(false);
      }
    };
    const timerId = setTimeout(() => {
      fetchDestinationData();
    }, 800);

    return () => { 
      isMounted = false; 
      clearTimeout(timerId);
    };
  }, [state.destination]);

  // 3. Budget Management Calculations
  const [expenseForm, setExpenseForm] = useState({ amount: "", category: "Food", description: "", date: "" });
  
  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!expenseForm.amount) return;
    const newExpense = {
      id: Date.now().toString(),
      amount: parseFloat(expenseForm.amount),
      category: expenseForm.category,
      description: expenseForm.description,
      date: expenseForm.date || new Date().toISOString().split('T')[0]
    };
    const updatedExpenses = [...(state.manualExpenses || []), newExpense];
    updateState({ manualExpenses: updatedExpenses });
    setExpenseForm({ amount: "", category: "Food", description: "", date: "" });
  };

  const getCategorizedSpending = () => {
    const categories: Record<string, number> = { Flights: 0, Hotel: 0, Activities: 0, Food: 0, Shopping: 0, Transport: 0, Other: 0 };
    
    // Add manual expenses
    (state.manualExpenses || []).forEach(exp => {
      if (categories[exp.category] !== undefined) categories[exp.category] += exp.amount;
      else categories["Other"] += exp.amount;
    });

    // Add activity expenses from itinerary
    if (state.itinerary && state.mood && state.itinerary[state.mood]) {
      Object.values(state.itinerary[state.mood]).forEach((day: any) => {
        if (day?.activities) {
          day.activities.forEach((act: any) => {
            if (act.price) categories.Activities += act.price;
          });
        }
      });
    }
    return categories;
  };

  const categorizedSpending = getCategorizedSpending();
  const detailedExpenses = useMemo(() => {
    const list: any[] = [];
    (state.manualExpenses || []).forEach(exp => {
      list.push({ title: exp.description || exp.category, amount: exp.amount, category: exp.category, date: exp.date });
    });
    if (state.itinerary && state.mood && state.itinerary[state.mood]) {
      Object.values(state.itinerary[state.mood]).forEach((day: any) => {
        if (day?.activities) {
          day.activities.forEach((act: any) => {
             if (act.price) {
                 list.push({ title: act.title, amount: act.price, category: "Activities", date: "Planned" });
             }
          });
        }
      });
    }
    return list;
  }, [state.manualExpenses, state.itinerary, state.mood]);

  const totalSpent = Object.values(categorizedSpending).reduce((a, b) => a + b, 0);
  const budgetProgress = state.budget > 0 ? Math.min((totalSpent / state.budget) * 100, 100) : 0;
  const remainingBudget = Math.max((state.budget || 0) - totalSpent, 0);

  // 4. AI Recommendation Center (Cached local heuristics)
  const aiRecommendations = useMemo(() => {
    const recs = [];
    const dest = state.destination || 'the city';
    // Activity Rec
    recs.push({ 
      type: "Activity", 
      title: `Explore Hidden Paths in ${dest}`, 
      desc: "Local trails offer free, breathtaking views.", 
      cost: "Free", 
      buttonText: "Add to Itinerary",
      action: `Please add "Explore Hidden Paths in ${dest}" to my itinerary.` 
    });
    // Food Rec
    recs.push({ 
      type: "Food", 
      title: "Try the Local Street Food Hub", 
      desc: "Highly rated by locals, usually opens after 6 PM.", 
      cost: "Low", 
      buttonText: "Find Nearby Food",
      action: `Find nearby street food hubs in ${dest} and add them to my itinerary.` 
    });
    // Weather Rec
    if (weather && weather.daily?.precipitation_probability_max?.[0] > 50) {
      recs.push({ 
        type: "Weather", 
        title: "Rain Expected Tomorrow", 
        desc: "Move outdoor activities to today.", 
        cost: "Optimize", 
        buttonText: "Weather Optimize",
        action: `It looks like rain is expected tomorrow in ${dest}. Please rearrange my itinerary to move outdoor activities to today.` 
      });
    }
    // Budget Rec
    if (budgetProgress > 80) {
      recs.push({ 
        type: "Budget", 
        title: "Budget Critical", 
        desc: `You can save ₹1000 by substituting tomorrow's dinner.`, 
        cost: "Save ₹1000", 
        buttonText: "Optimize Budget",
        action: `I'm running low on budget for my trip to ${dest}. Please optimize my itinerary to save some money.` 
      });
    }
    return recs;
  }, [state.destination, weather, budgetProgress]);

  // Daily Plan Overview Gathering
  const dailyPlan = useMemo(() => {
    const days = [];
    if (state.itinerary && state.mood && state.itinerary[state.mood]) {
      const plan = state.itinerary[state.mood];
      for (let i = 1; i <= (state.numDays || 3); i++) {
        days.push({
          day: i,
          activities: plan[`day${i}`]?.activities || plan[`Day ${i}`]?.activities || []
        });
      }
    }
    return days;
  }, [state.itinerary, state.mood, state.numDays]);

  // Booking Summary Gathering
  const bookingSummary = useMemo(() => {
    const items: any[] = [];
    // Add existing bookings if any (e.g., from external API)
    (state.bookings || []).forEach(b => items.push({ type: b.type, title: b.title, status: "Confirmed" }));
    
    // Add itinerary activities as Pending or Confirmed
    if (state.itinerary && state.mood && state.itinerary[state.mood]) {
      Object.values(state.itinerary[state.mood]).forEach((day: any) => {
        if (day?.activities) {
          day.activities.forEach((act: any) => {
            items.push({ type: "Activity", title: act.title, status: "Planned" });
          });
        }
      });
    }
    return items;
  }, [state.bookings, state.itinerary, state.mood]);

  return (
    <div style={{ backgroundColor: "#f0f2f5", minHeight: "100vh", padding: "24px", fontFamily: "system-ui, sans-serif" }}>
      <div style={{ maxWidth: "1200px", margin: "0 auto", display: "flex", flexDirection: "column", gap: "24px" }}>
        
        {/* =========================================
            1. SMART TRIP HEADER
            ========================================= */}
        <div style={{ backgroundColor: "#ffffff", padding: "24px", borderRadius: "12px", border: "1px solid #e9edef", display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "16px", boxShadow: "0 2px 4px rgba(0,0,0,0.02)" }}>
          <div>
            <h1 style={{ fontSize: "28px", fontWeight: "700", color: "#111b21", margin: "0 0 8px 0", display: "flex", alignItems: "center", gap: "8px" }}>
              <MapPin size={28} color="#00a884" />
              {state.destination || "Select Destination"}
            </h1>
            <div style={{ display: "flex", gap: "16px", color: "#667781", fontSize: "15px", flexWrap: "wrap" }}>
              <span style={{ display: "flex", alignItems: "center", gap: "6px" }}><Calendar size={16}/> {state.departureDate || "TBD"} — {state.returnDate || "TBD"}</span>
              <span style={{ display: "flex", alignItems: "center", gap: "6px" }}><Clock size={16}/> {state.numDays || 1} Days</span>
              <span style={{ display: "flex", alignItems: "center", gap: "6px" }}><Users size={16}/> {state.travelers || 1} Travelers</span>
              <span style={{ display: "flex", alignItems: "center", gap: "6px" }}><Wallet size={16}/> ₹{(state.budget || 0).toLocaleString()}</span>
            </div>
          </div>
          {weather?.current && (
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: "32px", fontWeight: "700", color: "#111b21" }}>{Math.round(weather.current.temperature_2m)}°C</div>
              <div style={{ fontSize: "15px", color: "#667781" }}>Current Weather</div>
            </div>
          )}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: "24px" }}>
          
          {/* LEFT COLUMN (8 cols) */}
          <div style={{ gridColumn: "span 12" }} className="lg:col-span-8 space-y-6">
            
            {/* =========================================
                2. COMPLETE TRIP DETAILS
                ========================================= */}
            <div style={{ backgroundColor: "#ffffff", padding: "24px", borderRadius: "12px", border: "1px solid #e9edef" }}>
              <h2 style={{ fontSize: "18px", fontWeight: "600", color: "#111b21", marginBottom: "16px" }}>Trip Summary</h2>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "16px" }}>
                <div><div style={{ fontSize: "13px", color: "#667781" }}>Destination</div><div style={{ fontWeight: "500" }}>{state.destination || "-"}</div></div>
                <div><div style={{ fontSize: "13px", color: "#667781" }}>Start Date</div><div style={{ fontWeight: "500" }}>{state.departureDate || "-"}</div></div>
                <div><div style={{ fontSize: "13px", color: "#667781" }}>End Date</div><div style={{ fontWeight: "500" }}>{state.returnDate || "-"}</div></div>
                <div><div style={{ fontSize: "13px", color: "#667781" }}>Mood</div><div style={{ fontWeight: "500", textTransform: "capitalize" }}>{state.mood || "-"}</div></div>
                <div><div style={{ fontSize: "13px", color: "#667781" }}>Travel Style</div><div style={{ fontWeight: "500" }}>{state.classType || "-"}</div></div>
                <div><div style={{ fontSize: "13px", color: "#667781" }}>Transportation</div><div style={{ fontWeight: "500", textTransform: "capitalize" }}>{state.transportType || "-"}</div></div>
              </div>
            </div>

            {/* =========================================
                5. DAILY PLAN OVERVIEW
                ========================================= */}
            <div style={{ backgroundColor: "#ffffff", padding: "24px", borderRadius: "12px", border: "1px solid #e9edef" }}>
              <h2 style={{ fontSize: "18px", fontWeight: "600", color: "#111b21", marginBottom: "16px" }}>Daily Plan Overview</h2>
              {dailyPlan.length > 0 ? (
                <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                  {dailyPlan.map((day) => (
                    <div key={day.day} style={{ padding: "16px", backgroundColor: "#f9fafb", borderRadius: "8px", border: "1px solid #f3f4f6" }}>
                      <h3 style={{ fontSize: "15px", fontWeight: "600", color: "#111b21", marginBottom: "12px" }}>Day {day.day}</h3>
                      {day.activities.length > 0 ? (
                        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                          {day.activities.map((act: any, idx: number) => (
                            <div key={idx} style={{ display: "flex", justifyContent: "space-between", fontSize: "14px", paddingBottom: "8px", borderBottom: "1px solid #e5e7eb" }}>
                              <div style={{ display: "flex", gap: "12px" }}>
                                <span style={{ fontWeight: "500", color: "#4f46e5" }}>{act.time || "TBD"}</span>
                                <span style={{ color: "#374151" }}>{act.title}</span>
                              </div>
                              <div style={{ display: "flex", gap: "16px", color: "#6b7280" }}>
                                <span>₹{act.price || 0}</span>
                                <span style={{ color: "#059669", fontWeight: "500" }}>Planned</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : <span style={{ fontSize: "14px", color: "#9ca3af" }}>No activities planned yet.</span>}
                    </div>
                  ))}
                </div>
              ) : (
                <span style={{ fontSize: "14px", color: "#9ca3af" }}>No itinerary generated yet. Use the planner to create one!</span>
              )}
            </div>

            {/* =========================================
                6. INTERACTIVE MAP (Google Maps)
                ========================================= */}
            <div style={{ backgroundColor: "#ffffff", padding: "24px", borderRadius: "12px", border: "1px solid #e9edef" }}>
              <h2 style={{ fontSize: "18px", fontWeight: "600", color: "#111b21", marginBottom: "16px", display: "flex", alignItems: "center", gap: "8px" }}>
                <Map size={20} color="#00a884" /> Interactive Map
              </h2>
              {coords ? (
                <div style={{ width: "100%", height: "400px", borderRadius: "8px", overflow: "hidden", border: "1px solid #e9edef" }}>
                  <iframe 
                    width="100%" 
                    height="100%" 
                    frameBorder="0" 
                    scrolling="no" 
                    marginHeight={0} 
                    marginWidth={0} 
                    src={`https://maps.google.com/maps?q=${coords.lat},${coords.lon}&z=13&hl=en&output=embed`}
                  ></iframe>
                </div>
              ) : (
                <div style={{ width: "100%", height: "200px", backgroundColor: "#f3f4f6", borderRadius: "8px", display: "flex", alignItems: "center", justifyContent: "center", color: "#9ca3af" }}>
                  Map unavailable (No coordinates)
                </div>
              )}
            </div>

            {/* =========================================
                7. LOCAL DISCOVERY
                ========================================= */}
            <div style={{ backgroundColor: "#ffffff", padding: "24px", borderRadius: "12px", border: "1px solid #e9edef" }}>
              <h2 style={{ fontSize: "18px", fontWeight: "600", color: "#111b21", marginBottom: "16px", display: "flex", alignItems: "center", gap: "8px" }}>
                <Crosshair size={20} color="#00a884" /> Local Discovery
              </h2>
              {loadingLocal ? (
                <div style={{ fontSize: "14px", color: "#6b7280" }}>Scouting nearby places...</div>
              ) : localPlaces.length > 0 ? (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: "12px" }}>
                  {localPlaces.filter(p => p.tags && (p.tags['name:en'] || p.tags.name)).slice(0, 10).map((place, idx) => (
                    <div key={idx} style={{ padding: "12px", border: "1px solid #e5e7eb", borderRadius: "8px", display: "flex", flexDirection: "column", gap: "4px" }}>
                      <span style={{ fontWeight: "500", fontSize: "14px", color: "#111b21" }}>{place.tags['name:en'] || place.tags.name}</span>
                      <span style={{ fontSize: "12px", color: "#6b7280", textTransform: "capitalize" }}>
                        {place.tags.tourism || place.tags.amenity || "Point of Interest"}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <span style={{ fontSize: "14px", color: "#9ca3af" }}>No local data found.</span>
              )}
            </div>

          </div>

          {/* RIGHT COLUMN (4 cols) */}
          <div style={{ gridColumn: "span 12" }} className="lg:col-span-4 space-y-6">
            
            {/* =========================================
                4. AI RECOMMENDATION CENTER
                ========================================= */}
            <div style={{ backgroundColor: "#ffffff", borderRadius: "12px", border: "1px solid #e9edef", borderTop: "4px solid #4f46e5", overflow: "hidden" }}>
              <div style={{ padding: "16px", borderBottom: "1px solid #e9edef", backgroundColor: "#fafafa" }}>
                <h2 style={{ fontSize: "16px", fontWeight: "700", color: "#111b21", display: "flex", alignItems: "center", gap: "8px" }}>
                  <Sparkles size={18} color="#4f46e5" /> MAVRIX Recommendations
                </h2>
              </div>
              <div style={{ display: "flex", flexDirection: "column" }}>
                {aiRecommendations.map((rec, idx) => (
                  <div key={idx} style={{ padding: "16px", borderBottom: "1px solid #f3f4f6" }}>
                    <div style={{ fontSize: "12px", color: "#4f46e5", fontWeight: "600", marginBottom: "4px" }}>{rec.type.toUpperCase()}</div>
                    <div style={{ fontSize: "14px", fontWeight: "600", color: "#111b21", marginBottom: "4px" }}>{rec.title}</div>
                    <div style={{ fontSize: "13px", color: "#4b5563", marginBottom: "8px" }}>{rec.desc}</div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontSize: "12px", color: "#059669", fontWeight: "500", backgroundColor: "#d1fae5", padding: "2px 8px", borderRadius: "12px" }}>{rec.cost}</span>
                      <button onClick={() => handleQuickAction(rec.action)} style={{ fontSize: "12px", color: "#4f46e5", background: "none", border: "none", cursor: "pointer", fontWeight: "500" }}>{rec.buttonText} →</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* =========================================
                3. BUDGET MANAGEMENT
                ========================================= */}
            <div style={{ backgroundColor: "#ffffff", padding: "24px", borderRadius: "12px", border: "1px solid #e9edef" }}>
              <h2 style={{ fontSize: "18px", fontWeight: "600", color: "#111b21", marginBottom: "16px" }}>Budget Overview</h2>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "16px" }}>
                <div><div style={{ fontSize: "12px", color: "#6b7280" }}>Total Budget</div><div style={{ fontSize: "16px", fontWeight: "600" }}>₹{(state.budget || 0).toLocaleString()}</div></div>
                <div><div style={{ fontSize: "12px", color: "#6b7280" }}>Spent</div><div style={{ fontSize: "16px", fontWeight: "600", color: "#e3341b" }}>₹{totalSpent.toLocaleString()}</div></div>
                <div><div style={{ fontSize: "12px", color: "#6b7280" }}>Remaining</div><div style={{ fontSize: "16px", fontWeight: "600", color: "#00a884" }}>₹{remainingBudget.toLocaleString()}</div></div>
              </div>
              <Progress value={budgetProgress} className="h-2 mb-6" />
              
              {/* Category Breakdown */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "20px" }}>
                {Object.entries(categorizedSpending).filter(([_, val]) => val > 0).map(([cat, val]) => (
                  <div key={cat} style={{ fontSize: "13px", display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "#6b7280" }}>{cat}</span>
                    <span style={{ fontWeight: "500" }}>₹{val.toLocaleString()}</span>
                  </div>
                ))}
              </div>

              {/* Detailed Expenses Breakdown */}
              {detailedExpenses.length > 0 && (
                <div style={{ borderTop: "1px solid #e5e7eb", paddingTop: "16px", marginBottom: "20px" }}>
                  <h3 style={{ fontSize: "14px", fontWeight: "600", marginBottom: "12px", color: "#374151" }}>Expense Details</h3>
                  <div style={{ display: "flex", flexDirection: "column", gap: "8px", maxHeight: "200px", overflowY: "auto" }}>
                    {detailedExpenses.map((exp, idx) => (
                      <div key={idx} style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", padding: "8px", backgroundColor: "#f9fafb", borderRadius: "6px" }}>
                        <div style={{ display: "flex", flexDirection: "column" }}>
                          <span style={{ fontWeight: "500", color: "#111b21" }}>{exp.title}</span>
                          <span style={{ fontSize: "11px", color: "#6b7280" }}>{exp.category} • {exp.date}</span>
                        </div>
                        <span style={{ fontWeight: "600", color: "#e3341b" }}>₹{exp.amount.toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Add Expense Form */}
              <div style={{ borderTop: "1px solid #e5e7eb", paddingTop: "16px" }}>
                <h3 style={{ fontSize: "14px", fontWeight: "600", marginBottom: "12px" }}>Add Expense</h3>
                <form onSubmit={handleAddExpense} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <input type="number" placeholder="Amount (₹)" value={expenseForm.amount} onChange={e => setExpenseForm({...expenseForm, amount: e.target.value})} required style={{ flex: 1, padding: "8px", borderRadius: "6px", border: "1px solid #d1d5db", fontSize: "13px" }} />
                    <select value={expenseForm.category} onChange={e => setExpenseForm({...expenseForm, category: e.target.value})} style={{ flex: 1, padding: "8px", borderRadius: "6px", border: "1px solid #d1d5db", fontSize: "13px", background: "white" }}>
                      <option value="Flights">Flights</option>
                      <option value="Hotel">Hotel</option>
                      <option value="Activities">Activities</option>
                      <option value="Food">Food</option>
                      <option value="Shopping">Shopping</option>
                      <option value="Transport">Transport</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <input type="text" placeholder="Description" value={expenseForm.description} onChange={e => setExpenseForm({...expenseForm, description: e.target.value})} style={{ padding: "8px", borderRadius: "6px", border: "1px solid #d1d5db", fontSize: "13px" }} />
                  <Button type="submit" style={{ width: "100%", backgroundColor: "#111b21", color: "white" }}>Add Expense</Button>
                </form>
              </div>
            </div>

            {/* =========================================
                8. WEATHER CARD
                ========================================= */}
            <div style={{ backgroundColor: "#ffffff", padding: "24px", borderRadius: "12px", border: "1px solid #e9edef" }}>
              <h2 style={{ fontSize: "18px", fontWeight: "600", color: "#111b21", marginBottom: "16px" }}>Weather Forecast</h2>
              {weather?.daily ? (
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px", backgroundColor: "#f3f4f6", borderRadius: "8px" }}>
                    <div>
                      <div style={{ fontSize: "13px", color: "#6b7280" }}>Today</div>
                      <div style={{ fontSize: "20px", fontWeight: "700", color: "#111b21" }}>{Math.round(weather.daily.temperature_2m_max[0])}°C / {Math.round(weather.daily.temperature_2m_min[0])}°C</div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: "13px", color: "#0ea5e9" }}>{weather.daily.precipitation_probability_max[0]}% Rain</div>
                    </div>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px", border: "1px solid #f3f4f6", borderRadius: "8px" }}>
                    <div>
                      <div style={{ fontSize: "13px", color: "#6b7280" }}>Tomorrow</div>
                      <div style={{ fontSize: "16px", fontWeight: "600", color: "#111b21" }}>{Math.round(weather.daily.temperature_2m_max[1])}°C / {Math.round(weather.daily.temperature_2m_min[1])}°C</div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: "13px", color: "#0ea5e9" }}>{weather.daily.precipitation_probability_max[1]}% Rain</div>
                    </div>
                  </div>
                </div>
              ) : (
                <div style={{ fontSize: "13px", color: "#9ca3af" }}>Fetching forecast...</div>
              )}
            </div>

            {/* =========================================
                10. BOOKING SUMMARY
                ========================================= */}
            <div style={{ backgroundColor: "#ffffff", padding: "24px", borderRadius: "12px", border: "1px solid #e9edef" }}>
              <h2 style={{ fontSize: "18px", fontWeight: "600", color: "#111b21", marginBottom: "16px" }}>Booking Summary</h2>
              {bookingSummary.length > 0 ? (
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  {bookingSummary.map((item, idx) => (
                    <div key={idx} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        {item.type === "Activity" ? <CheckCircle size={16} color="#6b7280" /> : <Building size={16} color="#6b7280" />}
                        <span style={{ fontSize: "14px", color: "#374151" }}>{item.title}</span>
                      </div>
                      <span style={{ fontSize: "12px", backgroundColor: item.status === "Confirmed" ? "#dcfce7" : "#fef3c7", color: item.status === "Confirmed" ? "#166534" : "#92400e", padding: "2px 8px", borderRadius: "12px", fontWeight: "500" }}>{item.status}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <span style={{ fontSize: "13px", color: "#9ca3af" }}>No bookings available.</span>
              )}
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}

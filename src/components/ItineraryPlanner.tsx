import React, { useState, useEffect } from "react";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "./ui/card";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "./ui/select";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "./ui/dialog";
import { ScrollArea } from "./ui/scroll-area";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { useCart } from "./CartContext";
import { useTravelContext } from "../contexts/TravelContext";
import { PaymentCheckout } from "./PaymentCheckout";
import { Toaster, toast } from "sonner";
import {
    Calendar,
    MapPin,
    Clock,
    RefreshCw,
    Heart,
    Zap,
    Mountain,
    Camera,
    Utensils,
    Music,
    Waves,
    Sun,
    Compass,
    Home,
    ShoppingCart,
    CreditCard,
    Star,
    Users,
    Phone,
    Plus,
    Minus,
    Map,
    Navigation,
    IndianRupee,
    Search,
    TrendingUp,
    DollarSign, // Added Icons
} from "lucide-react";
import {
    destinationService,
    City,
    WeatherData,
    Attraction,
    CountryInfo,
    NewsArticle
} from "../lib/services/destination.service";

// --- Interfaces ---
interface Activity {
    /* ... Interface unchanged ... */
    time: string;
    title: string;
    description: string;
    duration: string;
    type: string;
    price: number;
    location: string;
    rating: number;
    bookable: boolean;
    coordinates: [number, number];
    localGuide?: string;
}
interface DayPlan {
    /* ... Interface unchanged ... */
    title: string;
    activities: Activity[];
}
interface MoodItinerary {
    /* ... Interface unchanged ... */
    [day: string]: DayPlan;
}
interface ItineraryData {
    /* ... Interface unchanged ... */
    [mood: string]: MoodItinerary;
}
// --- End Interfaces ---

export function ItineraryPlanner() {
    const { state, updateState } = useTravelContext();
    const selectedMood = state.mood;
    const setSelectedMood = (mood: string) => updateState({ mood });
    
    const [selectedDay, setSelectedDay] = useState("day1");
    // --- New State Variables ---
    const locationInput = state.destination;
    const setLocationInput = (destination: string) => updateState({ destination });
    
    const numDays = state.numDays;
    const setNumDays = (numDays: number | ((prev: number) => number)) => {
        if (typeof numDays === 'function') {
            updateState({ numDays: numDays(state.numDays) });
        } else {
            updateState({ numDays });
        }
    };
    
    const budgetInput = state.budget ? state.budget.toString() : "";
    const setBudgetInput = (val: string) => {
        const budget = parseInt(val.replace(/\D/g,''));
        updateState({ budget: isNaN(budget) ? 0 : budget });
    };
    // -------------------------
    const [isMapOpen, setIsMapOpen] = useState(false);
    const [selectedLocation, setSelectedLocation] = useState<Activity | null>(null);
    const [isPaymentOpen, setIsPaymentOpen] = useState(false);
    const [hasGeneratedOrShuffled, setHasGeneratedOrShuffled] = useState(false); // Combined state
    const [isCartAnimating, setIsCartAnimating] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [aiAlert, setAiAlert] = useState("");
    const { cart, addToCart, removeFromCart, getCartTotal, getCartCount } =
        useCart();
    
    // State holds the currently displayed itinerary
    const [displayedItinerary, setDisplayedItinerary] = useState<ItineraryData>({});
    const [liveAiItinerary, setLiveAiItinerary] = useState<any[]>([]);
    const [numDaysDisplay, setNumDaysDisplay] = useState<string>("3");

    // New state variables for destination service
    const [citySuggestions, setCitySuggestions] = useState<City[]>([]);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [destinationCoords, setDestinationCoords] = useState<{ lat: number; lon: number } | null>(null);
    const [weatherData, setWeatherData] = useState<WeatherData | null>(null);
    const [attractions, setAttractions] = useState<Attraction[]>([]);
    const [countryInfo, setCountryInfo] = useState<CountryInfo | null>(null);
    const [newsArticles, setNewsArticles] = useState<NewsArticle[]>([]);
    const [isLoadingDestination, setIsLoadingDestination] = useState(false);
    const [travelInsights, setTravelInsights] = useState<string[]>([]);
    const searchTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
    const lastLoadedLocationRef = React.useRef<string>("");

    const sessionId = "user-123";

    const moods = [
        {
            id: "relaxing",
            label: "Relaxing",
            icon: Waves,
            color: "bg-blue-100 text-blue-600",
        },
        {
            id: "adventurous",
            label: "Adventurous",
            icon: Mountain,
            color: "bg-green-100 text-green-600",
        },
        {
            id: "social",
            label: "Social",
            icon: Music,
            color: "bg-purple-100 text-purple-600",
        },
        {
            id: "cultural",
            label: "Cultural",
            icon: Camera,
            color: "bg-orange-100 text-orange-600",
        },
        {
            id: "luxury",
            label: "Luxury",
            icon: Sun,
            color: "bg-yellow-100 text-yellow-600",
        },
        {
            id: "foodie",
            label: "Foodie",
            icon: Utensils,
            color: "bg-red-100 text-red-600",
        },
        {
            id: "explorer",
            label: "Explorer",
            icon: Compass,
            color: "bg-emerald-100 text-emerald-600",
        },
        {
            id: "local",
            label: "Local",
            icon: Home,
            color: "bg-amber-100 text-amber-600",
        },
    ];

    const selectedMoodRef = React.useRef(selectedMood);
    useEffect(() => {
        selectedMoodRef.current = selectedMood;
    }, [selectedMood]);

    const numDaysRef = React.useRef(numDays);
    useEffect(() => {
        numDaysRef.current = numDays;
    }, [numDays]);

    const fetchAiItinerary = async () => {
        try {
            const response = await fetch(
                `http://127.0.0.1:8000/api/itinerary/${sessionId}`,
            );

            const data = await response.json();

            if (data.success && data.itinerary) {
                if (data.location) setLocationInput(data.location);
                if (data.budget !== undefined) setBudgetInput(data.budget.toString());
                if (data.num_days) {
                    setNumDays(data.num_days);
                    setNumDaysDisplay(data.num_days.toString());
                }
                if (data.mood) setSelectedMood(data.mood);

                const currentMood = data.mood || selectedMoodRef.current;
                const activeNumDays = data.num_days || numDaysRef.current;
                
                const groupedActivities: any = {
                    [currentMood]: {},
                };

                for (let day = 1; day <= activeNumDays; day++) {
                    groupedActivities[currentMood][`day${day}`] = {
                        title: `AI Day ${day}`,
                        activities: [],
                    };
                }

                data.itinerary.forEach((activity: any, index: number) => {
                    const dayNumber = activity.day || (index % activeNumDays) + 1;
                    
                    if (!groupedActivities[currentMood][`day${dayNumber}`]) {
                        groupedActivities[currentMood][`day${dayNumber}`] = { title: `AI Day ${dayNumber}`, activities: [] };
                    }

                    groupedActivities[currentMood][`day${dayNumber}`].activities.push(activity);
                });

                setDisplayedItinerary((prev) => ({
                    ...prev,
                    ...groupedActivities,
                }));
            }
        } catch (error) {
            console.error("AI itinerary fetch failed", error);
        }
    };

    useEffect(() => {
        fetchAiItinerary();

        const refreshItinerary = () => {
            fetchAiItinerary();
        };

        window.addEventListener("itineraryUpdated", refreshItinerary);

        return () => {
            window.removeEventListener("itineraryUpdated", refreshItinerary);
        };
    }, []);

    // weather alert
    useEffect(() => {
        const checkAlerts = async () => {
            try {
                const response = await fetch(
                    `http://127.0.0.1:8000/api/alerts/${sessionId}`,
                );

                const data = await response.json();

                if (data.alert) {
                    setAiAlert(data.message);
                    // Automatically request a replan to generate a proposal when an alert hits
                    await fetch("http://127.0.0.1:8000/api/replan-itinerary", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ session_id: sessionId, reason: data.reason, location: lastLoadedLocationRef.current || locationInput })
                    });
                }
            } catch (error) {
                console.error("Alert fetch failed", error);
            }
        };

        checkAlerts();

        const interval = setInterval(checkAlerts, 60000);

        return () => clearInterval(interval);
    }, []);

    // aiAlert rendering moved into JSX return block below
    
    const handleMoodChange = async (moodId: string) => {
        setSelectedMood(moodId);
        setSelectedDay("day1");
        setIsLoading(true);
        try {
            await fetch("http://127.0.0.1:8000/api/generate-itinerary", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    session_id: sessionId,
                    mood: moodId,
                    location: locationInput,
                    num_days: numDays,
                    budget: budgetInput
                }),
            });
            window.dispatchEvent(new CustomEvent("itineraryUpdated"));
        } catch (error) {
            console.error("Failed to generate itinerary for mood:", error);
        } finally {
            setIsLoading(false);
        }
    };

    // Generate fallback activities for the current destination
    const generateFallbackItinerary = (): ItineraryData => {
        if (!locationInput.trim()) return {};
        const activities = destinationService.generateActivities(locationInput, selectedMood, budgetInput, numDays);
        const result: ItineraryData = { [selectedMood]: {} };
        const dayKeys = Array.from({ length: numDays }, (_, i) => `day${i + 1}`);
        dayKeys.forEach(dayKey => {
            result[selectedMood][dayKey] = { title: `Day ${dayKey.replace('day', '')} in ${locationInput}`, activities: [] };
        });
        activities.forEach((activity, index) => {
            const targetDayNum = activity.day || (index % numDays) + 1;
            const targetDay = `day${targetDayNum}`;
            if (!result[selectedMood][targetDay]) {
                result[selectedMood][targetDay] = { title: `Day ${targetDayNum} in ${locationInput}`, activities: [] };
            }
            result[selectedMood][targetDay].activities.push(activity);
        });
        return result;
    };

    // Broadcast context to AIChat - Actually no longer needed as AIChat will use useTravelContext directly, 
    // but kept for backward compatibility with other legacy listeners.
    useEffect(() => {
        const context = {
            location: locationInput,
            numDays,
            budget: budgetInput,
            mood: selectedMood,
            currentItinerary: displayedItinerary
        };
        updateState({ itinerary: displayedItinerary });
        window.dispatchEvent(new CustomEvent("plannerContextUpdate", { detail: context }));
    }, [locationInput, numDays, budgetInput, selectedMood, displayedItinerary]);

    // Autocomplete effect
    useEffect(() => {
        if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
        if (locationInput.trim().length < 2) { setCitySuggestions([]); return; }
        searchTimeoutRef.current = setTimeout(async () => {
            const cities = await destinationService.searchCities(locationInput);
            setCitySuggestions(cities);
            setShowSuggestions(cities.length > 0);
        }, 400);
        return () => { if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current); };
    }, [locationInput]);

    // Load all destination data
    const loadDestinationData = async (lat: number, lon: number, countryName: string, cityName: string) => {
        lastLoadedLocationRef.current = cityName + (countryName ? `, ${countryName}` : '');
        setIsLoadingDestination(true);
        try {
            const [weather, countryData, attractionData, newsData] = await Promise.all([
                destinationService.getWeather(lat, lon),
                destinationService.getCountryInfo(countryName),
                destinationService.getAttractions(lat, lon),
                destinationService.getNews(cityName)
            ]);
            setWeatherData(weather);
            setCountryInfo(countryData);
            setAttractions(attractionData);
            setNewsArticles(newsData);
            if (weather) {
                setTravelInsights(destinationService.generateInsights(weather, locationInput));
            }
        } catch (err) {
            console.error('Error loading destination data:', err);
        } finally {
            setIsLoadingDestination(false);
        }
    };

    const handleCitySelect = (city: City) => {
        setLocationInput(city.name + (city.country ? `, ${city.country}` : ''));
        setDestinationCoords({ lat: city.lat, lon: city.lon });
        setCitySuggestions([]);
        setShowSuggestions(false);
        loadDestinationData(city.lat, city.lon, city.country, city.name);
    };

    // Automatically geocode and load weather/news/attractions when locationInput changes
    useEffect(() => {
        if (!locationInput.trim()) {
            setWeatherData(null);
            setNewsArticles([]);
            setAttractions([]);
            setDestinationCoords(null);
            setTravelInsights([]);
            setCountryInfo(null);
            lastLoadedLocationRef.current = "";
            return;
        }

        // Avoid refetching if locationInput matches the last loaded location
        const normalizedInput = locationInput.split(',')[0].trim().toLowerCase();
        const normalizedLoaded = lastLoadedLocationRef.current.split(',')[0].trim().toLowerCase();
        if (normalizedLoaded && (normalizedInput === normalizedLoaded || normalizedInput.startsWith(normalizedLoaded) || normalizedLoaded.startsWith(normalizedInput))) {
            return;
        }

        const timer = setTimeout(async () => {
            try {
                const cities = await destinationService.searchCities(locationInput);
                if (cities && cities.length > 0) {
                    const match = cities[0];
                    const matchName = match.name + (match.country ? `, ${match.country}` : '');
                    
                    // Double check before fetching
                    const normalizedMatchName = match.name.toLowerCase();
                    const normalizedCurrentLoaded = lastLoadedLocationRef.current.split(',')[0].trim().toLowerCase();
                    if (normalizedCurrentLoaded === normalizedMatchName) {
                        return;
                    }
                    
                    setDestinationCoords({ lat: match.lat, lon: match.lon });
                    loadDestinationData(match.lat, match.lon, match.country, match.name);
                }
            } catch (err) {
                console.error("Auto-geocoding failed:", err);
            }
        }, 1200);

        return () => clearTimeout(timer);
    }, [locationInput]);

    // Safely get the current day's plan
    const getCurrentItinerary = (): DayPlan => {
        const moodData = displayedItinerary[selectedMood];
        const dayData = moodData?.[selectedDay];
        return (
            dayData || {
                title: `Plan for ${selectedDay.replace("day", "Day ")}`,
                activities: [],
            }
        );
    };

    // --- Helper Functions (unchanged) ---
    const getActivityIcon = (type: string) => {
        /* ... */
        switch (type) {
            case "wellness":
                return Heart;
            case "food":
                return Utensils;
            case "leisure":
                return Waves;
            case "adventure":
                return Mountain;
            case "culture":
                return Camera;
            case "nature":
                return Mountain;
            case "local":
                return Home;
            case "mixed":
                return Compass;
            case "social":
                return Music;
            default:
                return MapPin;
        }
    };
    const triggerCartAnimation = () => {
        /* ... */
        setIsCartAnimating(true);
        setTimeout(() => {
            setIsCartAnimating(false);
        }, 300);
    };
    const bookActivity = (activity: Activity) => {
        /* ... */
        addToCart(activity);
        toast.success(
            `${activity.title} added to cart! Click cart to checkout.`,
            { duration: 2000 },
        );
        triggerCartAnimation();
    };
    const handleAddToCart = (activity: Activity) => {
        /* ... */
        addToCart(activity);
        toast.success(`${activity.title} added to cart!`, { duration: 2000 });
        triggerCartAnimation();
    };
    const viewOnMap = (activity: Activity) => {
        /* ... */
        setSelectedLocation(activity);
        setIsMapOpen(true);
    };
    const parseTime = (timeStr: string): number => {
        /* ... */
        if (!timeStr || !timeStr.includes(":")) {
            console.warn("Invalid time format received:", timeStr);
            return 0;
        }
        const [time, modifier] = timeStr.split(" ");
        let [hours, minutes] = time.split(":").map(Number);
        hours = isNaN(hours) ? 0 : hours;
        minutes = isNaN(minutes) ? 0 : minutes;

        if (hours === 12) hours = modifier === "AM" ? 0 : 12;
        else if (modifier === "PM") hours += 12;
        return hours * 60 + minutes;
    };
    const getTimeOfDay = (
        timeStr: string,
    ): "morning" | "afternoon" | "evening" => {
        /* ... */
        const totalMinutes = parseTime(timeStr);
        if (totalMinutes < 12 * 60) return "morning";
        if (totalMinutes < 17 * 60) return "afternoon";
        return "evening";
    };
    // ------------------------------------

    // Generates full plan for specified days via backend
    const generateAiItinerary = async () => {
        if (!locationInput.trim()) {
            toast.error("Please enter a location first.");
            return;
        }
        setIsLoading(true);
        setHasGeneratedOrShuffled(false);

        // Create base titles dynamically
        const baseTitles: { [key: string]: string } = {};
        const dayKeys = Array.from(
            { length: numDays },
            (_, i) => `day${i + 1}`,
        );
        dayKeys.forEach((dayKey) => {
            baseTitles[dayKey] =
                `AI Generated ${dayKey.replace("day", "Day ")}`;
        });

        try {
            const response = await fetch(
                "http://127.0.0.1:8000/api/generate-itinerary",
                {
                    // Ensure URL/port
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    // --- Send all inputs ---
                    body: JSON.stringify({
                        mood: selectedMood,
                        location: locationInput,
                        num_days: numDays,
                        budget: budgetInput, // Send budget string (can be empty)
                    }),
                    // -----------------------
                },
            );

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(
                    errorData.detail ||
                        "Failed to fetch activities from backend",
                );
            }

            const generatedActivities: Activity[] = await response.json();
            const expectedMinActivities = numDays * 3;

            if (
                !Array.isArray(generatedActivities) ||
                generatedActivities.length < expectedMinActivities
            ) {
                console.warn(
                    `Received fewer activities (${generatedActivities.length}) than expected minimum (${expectedMinActivities}).`,
                );
                if (generatedActivities.length === 0)
                    throw new Error("Backend returned no activities.");
            }

            // --- Distribute activities across DYNAMIC number of days ---
            const newMoodItinerary: MoodItinerary = {};
            dayKeys.forEach((dayKey) => {
                newMoodItinerary[dayKey] = {
                    title: `${baseTitles[dayKey]} (AI)`,
                    activities: [],
                };
            });

            generatedActivities.forEach((activity, index) => {
                const targetDayKey = dayKeys[index % numDays]; // Use numDays for distribution
                if (newMoodItinerary[targetDayKey]) {
                    newMoodItinerary[targetDayKey].activities.push(activity);
                } else {
                    console.error(`Target day ${targetDayKey} does not exist.`); // Should not happen
                }
            });

            // Sort activities within each day
            dayKeys.forEach((dayKey) => {
                if (newMoodItinerary[dayKey]?.activities) {
                    newMoodItinerary[dayKey].activities.sort(
                        (a, b) => parseTime(a.time) - parseTime(b.time),
                    );
                }
            });
            // --- End Distribution ---

            setDisplayedItinerary((prev) => ({
                ...prev,
                [selectedMood]: newMoodItinerary,
            }));
            setHasGeneratedOrShuffled(true); // Indicate generation happened
            // Update selectedDay if it's now out of bounds
            if (parseInt(selectedDay.replace("day", "")) > numDays) {
                setSelectedDay("day1");
            }
            toast.success(
                `✨ AI generated a ${numDays}-day ${selectedMood} plan for ${locationInput}!`,
                { duration: 2500 },
            );
        } catch (error: any) {
            console.error("Error generating AI itinerary:", error);
            toast.error(
                `Error: ${error.message || "Could not generate AI plan."}`,
                { duration: 3000 },
            );
            // Revert to fallback data on error
            const fallback = generateFallbackItinerary();
            setDisplayedItinerary((prev) => ({
                ...prev,
                ...fallback,
            }));
        } finally {
            setIsLoading(false);
        }
    };

    // Reshuffle activities across days
    const reshuffleActivities = () => {
        const moodData = displayedItinerary[selectedMood];
        if (!moodData || typeof moodData !== 'object') {
            // Generate fresh activities as fallback
            const fallback = generateFallbackItinerary();
            if (Object.keys(fallback).length > 0) {
                setDisplayedItinerary(prev => ({ ...prev, ...fallback }));
                setHasGeneratedOrShuffled(true);
                toast.success(`✨ Generated ${selectedMood} activities for ${locationInput}!`, { duration: 2000 });
            } else {
                toast.error('Please enter a destination first.');
            }
            return;
        }

        const shuffle = <T,>(arr: T[]): T[] => {
            const copy = [...arr];
            for (let i = copy.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [copy[i], copy[j]] = [copy[j], copy[i]];
            }
            return copy;
        };

        const allActivities: Activity[] = [];
        Object.values(moodData).forEach((day: DayPlan | undefined | null) => {
            if (day && Array.isArray(day.activities)) {
                day.activities.forEach(a => { if (a) allActivities.push(a); });
            }
        });

        if (allActivities.length === 0) {
            toast.error('No activities to shuffle.');
            return;
        }

        const shuffled = shuffle(allActivities);
        const dayKeys = Array.from({ length: numDays }, (_, i) => `day${i + 1}`);
        const newMoodItinerary: MoodItinerary = {};
        dayKeys.forEach(dayKey => {
            newMoodItinerary[dayKey] = { title: `Day ${dayKey.replace('day', '')} (Shuffled)`, activities: [] };
        });
        shuffled.forEach((activity, index) => {
            const targetDay = dayKeys[index % numDays];
            if (newMoodItinerary[targetDay]) {
                newMoodItinerary[targetDay].activities.push(activity);
            }
        });
        dayKeys.forEach(dayKey => {
            if (newMoodItinerary[dayKey]?.activities) {
                newMoodItinerary[dayKey].activities.sort((a, b) => parseTime(a.time) - parseTime(b.time));
            }
        });

        setDisplayedItinerary(prev => ({ ...prev, [selectedMood]: newMoodItinerary }));
        setHasGeneratedOrShuffled(true);
        toast.success(`✨ Activities reshuffled across ${numDays} days!`, { duration: 2000 });
    };

    // MapView component (unchanged)
    const MapView = ({ activity }: { activity: Activity | null } /* ... */) => (
        <div className="space-y-4">
            {activity ? (
                <>
                    <div className="h-64 bg-gradient-to-br from-green-100 to-blue-100 rounded-lg flex items-center justify-center">
                        <div className="text-center space-y-2">
                            <MapPin className="w-12 h-12 mx-auto text-primary" />
                            <h3 className="font-medium">{activity.title}</h3>
                            <p className="text-sm text-muted-foreground">
                                {activity.location}
                            </p>
                            {activity.coordinates && (
                                <p className="text-xs text-muted-foreground">
                                    Coordinates: {activity.coordinates[0]},{" "}
                                    {activity.coordinates[1]}
                                </p>
                            )}
                        </div>
                    </div>
                    <div className="space-y-2">
                        <Button className="w-full" variant="outline">
                            <Navigation className="w-4 h-4 mr-2" />
                            Get Directions
                        </Button>
                        <Button className="w-full" variant="outline">
                            <Phone className="w-4 h-4 mr-2" />
                            Call Vendor
                        </Button>
                    </div>
                </>
            ) : (
                <p>No location selected.</p>
            )}
        </div>
    );

    // --- JSX ---
    return (
        <div className="space-y-6">
            <Toaster position="bottom-right" />

            {/* Header with Cart (Keep original) */}
            <div className="flex items-center justify-between">
                <div className="space-y-2">
                    <h2 className="text-2xl font-semibold">
                        Mood & Location Planning
                    </h2>
                    <p className="text-muted-foreground">
                        AI adapts your trip based on your mood and chosen place
                    </p>
                </div>
                {/* Cart Button and Dialog (Keep original) */}
                <Dialog>
                    <DialogTrigger asChild>
                        <Button
                            variant="outline"
                            className={`relative transition-transform duration-300 ease-out ${
                                isCartAnimating ? "scale-110" : "scale-100"
                            }`}
                        >
                            <ShoppingCart className="w-4 h-4 mr-2" />
                            Cart ({getCartCount()})
                            {getCartCount() > 0 && (
                                <Badge className="absolute -top-2 -right-2 px-1 min-w-[1.25rem] h-5">
                                    {" "}
                                    {/* Original Position */}
                                    {getCartCount()}
                                </Badge>
                            )}
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-md">
                        {/* ... Cart Content ... */}
                        <DialogHeader>
                            <DialogTitle>Your Activity Cart</DialogTitle>
                            <DialogDescription>
                                Review and book your selected activities
                            </DialogDescription>
                        </DialogHeader>
                        <ScrollArea className="max-h-96">
                            <div className="space-y-4 p-1">
                                {!cart || cart.length === 0 ? (
                                    <p className="text-center text-muted-foreground py-8">
                                        Your cart is empty
                                    </p>
                                ) : (
                                    cart.map((item: any) => (
                                        <div
                                            key={item.id}
                                            className="flex items-center justify-between p-3 border rounded-lg bg-background hover:bg-muted/50"
                                        >
                                            <div className="flex-1 mr-2">
                                                <h4 className="text-sm font-medium">
                                                    {item.title}
                                                </h4>
                                                <p className="text-xs text-muted-foreground">
                                                    {item.location}
                                                </p>
                                                <div className="flex items-center space-x-2 mt-1">
                                                    <IndianRupee className="w-3 h-3" />
                                                    <span className="text-sm font-medium">
                                                        {(
                                                            item.price || 0
                                                        ).toLocaleString()}
                                                    </span>
                                                    <span className="text-xs text-muted-foreground">
                                                        x {item.quantity || 1}
                                                    </span>
                                                </div>
                                            </div>
                                            <Button
                                                size="icon"
                                                variant="ghost"
                                                onClick={() =>
                                                    removeFromCart(item.id!)
                                                }
                                                className="h-8 w-8"
                                            >
                                                <Minus className="w-4 h-4" />
                                            </Button>
                                        </div>
                                    ))
                                )}
                            </div>
                        </ScrollArea>
                        {cart && cart.length > 0 && (
                            <div className="space-y-4 pt-4 border-t mt-4">
                                <div className="flex items-center justify-between font-medium">
                                    <span>Total:</span>
                                    <div className="flex items-center space-x-1">
                                        <IndianRupee className="w-4 h-4" />
                                        <span>
                                            {getCartTotal().toLocaleString()}
                                        </span>
                                    </div>
                                </div>
                                <Button
                                    className="w-full"
                                    onClick={() => setIsPaymentOpen(true)}
                                >
                                    <CreditCard className="w-4 h-4 mr-2" />
                                    Proceed to Payment
                                </Button>
                            </div>
                        )}
                    </DialogContent>
                </Dialog>
            </div>

            {/* Mood Insights */}
            <Card className="bg-gradient-to-r from-purple-50 to-pink-50 border-purple-200">
                <CardHeader>
                    <CardTitle className="flex items-center space-x-2 text-purple-700">
                        <Zap className="w-5 h-5" />
                        <span>AI Insights & Tips</span>
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="space-y-2 text-sm">
                        {hasGeneratedOrShuffled && ( // Updated message
                            <p className="font-medium text-purple-800">
                                🔄 AI has generated a fresh {numDays}-day plan
                                for your '{selectedMood}' mood in{" "}
                                {locationInput}! Check Day 1-{numDays}.
                            </p>
                        )}
                        <p>
                            📍 Enter your destination, trip duration (1-7 days),
                            and optionally a budget.
                        </p>
                        <p>
                            💖 Select the mood that best fits your desired trip
                            vibe.
                        </p>
                        <p>
                            ⚡ Click "Generate AI Plan" to get a custom
                            itinerary!
                        </p>
                        <p className="text-xs text-muted-foreground pt-2">
                            (Tip: The "Reshuffle" button randomizes the order of your current activities.)
                        </p>
                    </div>
                </CardContent>
            </Card>
            {/* --- MODIFIED: Location, Days, Budget Input Card --- */}
            <Card>
                <CardHeader className="pb-4">
                    {" "}
                    {/* Reduced bottom padding */}
                    <CardTitle className="flex items-center space-x-2 text-base font-medium">
                        {" "}
                        {/* Smaller title */}
                        <MapPin className="w-4 h-4" />
                        <span>Trip Details</span>
                    </CardTitle>
                    {/* Removed CardDescription or make it smaller if needed */}
                    {liveAiItinerary.length > 0 && (
                        <div className="mt-3">
                            <Badge className="bg-green-100 text-green-700">
                                🤖 AI Live Updates Active
                            </Badge>
                        </div>
                    )}
                </CardHeader>
                <CardContent>
                    {/* Use Flexbox for side-by-side layout, wrap on smaller screens */}
                    <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 items-start sm:items-end">
                        {" "}
                        {/* Gap adjusted */}
                        {/* Location Input with Autocomplete */}
                        <div className="space-y-1.5 flex-3 w-full sm:w-auto">
                            {" "}
                            {/* flex-1 allows growth */}
                            <Label
                                htmlFor="location"
                                className="text-xs font-normal"
                            >
                                Location
                            </Label>{" "}
                            {/* Smaller label */}
                            <div className="relative">
                                <Input
                                    type="text"
                                    id="location"
                                    placeholder="Search any destination..."
                                    value={locationInput}
                                    onChange={(e) => setLocationInput(e.target.value)}
                                    onFocus={() => { if (citySuggestions.length > 0) setShowSuggestions(true); }}
                                    onBlur={() => { setTimeout(() => setShowSuggestions(false), 200); }}
                                    aria-label="Location Input"
                                    className="h-9 text-sm"
                                    autoComplete="off"
                                />
                                {showSuggestions && citySuggestions.length > 0 && (
                                    <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-white border rounded-lg shadow-lg overflow-hidden">
                                        {citySuggestions.map((city, i) => (
                                            <button
                                                key={i}
                                                onMouseDown={(e) => { e.preventDefault(); handleCitySelect(city); }}
                                                className="w-full text-left px-3 py-2 text-sm hover:bg-blue-50 transition-colors flex items-center gap-2"
                                            >
                                                <MapPin className="w-3 h-3 text-muted-foreground flex-shrink-0" />
                                                <span className="truncate">{city.name}{city.state ? `, ${city.state}` : ''}{city.country ? `, ${city.country}` : ''}</span>
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                        {/* Number of Days Input */}
                        <div className="space-y-1.5 w-full sm:w-auto sm:min-w-[80px]">
                            <Label
                                htmlFor="numDays"
                                className="text-xs font-normal"
                            >
                                Days (1-7)
                            </Label>
                            <Input
                                type="text" // Keep as text to allow intermediate states
                                id="numDays"
                                value={numDaysDisplay} // Bind to the display state
                                onChange={(e) => {
                                    const newValue = e.target.value;
                                    // Allow only empty string or a single digit from 1 to 7
                                    if (/^[1-7]?$/.test(newValue)) {
                                        setNumDaysDisplay(newValue); // Update display immediately

                                        // If it's a valid number, update the actual numDays state
                                        const val = parseInt(newValue, 10);
                                        if (
                                            !isNaN(val) &&
                                            val >= 1 &&
                                            val <= 7
                                        ) {
                                            setNumDays(val);
                                            // Reset selectedDay if it becomes invalid
                                            if (
                                                parseInt(
                                                    selectedDay.replace(
                                                        "day",
                                                        "",
                                                    ),
                                                ) > val
                                            ) {
                                                setSelectedDay("day1");
                                            }
                                        }
                                    }
                                    // Do nothing if the input doesn't match the regex (e.g., letters, '0', '8')
                                }}
                                onBlur={() => {
                                    // If the user leaves the field empty or invalid, reset to 1
                                    const val = parseInt(numDaysDisplay, 10);
                                    if (isNaN(val) || val < 1 || val > 7) {
                                        setNumDays(1);
                                        setNumDaysDisplay("1");
                                        if (selectedDay !== "day1")
                                            setSelectedDay("day1"); // Ensure day selector resets
                                    }
                                }}
                                maxLength={1} // Only allow one character
                                aria-label="Number of days for itinerary (1 to 7)"
                                className="h-9 text-sm" // Keep smaller style
                            />
                        </div>
                        {/* Budget Input */}
                        <div className="space-y-1.5 w-full sm:w-auto sm:min-w-[120px]">
                            {" "}
                            {/* Min width */}
                            <Label
                                htmlFor="budget"
                                className="text-xs font-normal"
                            >
                                Budget (Optional)
                            </Label>{" "}
                            {/* Smaller label */}
                            <Input
                                type="text"
                                id="budget"
                                placeholder="E.g., 5000 INR or 'Low'"
                                value={budgetInput}
                                onChange={(e) => setBudgetInput(e.target.value)}
                                aria-label="Optional budget for the trip"
                                className="h-9 text-sm" // Smaller height and text
                            />
                        </div>
                    </div>
                    {/* Main AI Generation Button */}
                    <Button
                        onClick={generateAiItinerary}
                        variant="default"
                        disabled={isLoading || !locationInput.trim()}
                        className="sm:w-20vw px-4 my-5" // Standard padding, auto width on larger screens
                        size="sm" // Standard button size
                    >
                        {isLoading ? (
                            <>
                                <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                                Generating... {/* Shorter text */}
                            </>
                        ) : (
                            <>
                                <Zap className="w-4 h-4 mr-2" />
                                Generate AI Plan {/* Shorter text */}
                            </>
                        )}
                    </Button>
                </CardContent>
            </Card>

            {/* === AI ALERT (was dead code, now properly in render) === */}
            {aiAlert && (
                <Card className="border-yellow-300 bg-yellow-50">
                    <CardContent className="p-4">
                        <div className="font-semibold text-yellow-700 mb-3">
                            {aiAlert}
                        </div>
                        <div className="flex gap-2">
                            <Button
                                size="sm"
                                onClick={async () => {
                                    try {
                                        await fetch("http://127.0.0.1:8000/api/confirm-replan", {
                                            method: "POST",
                                            headers: { "Content-Type": "application/json" },
                                            body: JSON.stringify({ session_id: sessionId }),
                                        });
                                        window.dispatchEvent(new CustomEvent("itineraryUpdated"));
                                        setAiAlert("");
                                    } catch (error) {
                                        console.error(error);
                                    }
                                }}
                            >
                                Apply Changes
                            </Button>
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={async () => {
                                    try {
                                        await fetch("http://127.0.0.1:8000/api/cancel-replan", {
                                            method: "POST",
                                            headers: { "Content-Type": "application/json" },
                                            body: JSON.stringify({ session_id: sessionId }),
                                        });
                                        setAiAlert("");
                                    } catch (error) {
                                        console.error(error);
                                    }
                                }}
                            >
                                Dismiss
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* === DESTINATION HERO === */}
            {destinationCoords && locationInput.trim() && (
                <Card className="overflow-hidden rounded-3xl shadow-lg">
                    <div className="relative bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-700 p-8 text-white">
                        <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg width=\'40\' height=\'40\' viewBox=\'0 0 40 40\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cg fill=\'%23ffffff\' fill-opacity=\'0.12\'%3E%3Ccircle cx=\'20\' cy=\'20\' r=\'2\'/%3E%3C/g%3E%3C/svg%3E")' }} />
                        <div className="relative z-10">
                            <div className="flex items-center gap-3 mb-3">
                                {countryInfo?.flag && <span className="text-3xl">{countryInfo.flag}</span>}
                                <div>
                                    <h2 className="text-2xl font-bold tracking-tight">{locationInput}</h2>
                                    {countryInfo?.region && <p className="text-sm text-white/70">{countryInfo.region}</p>}
                                </div>
                            </div>
                            {countryInfo && (
                                <div className="flex flex-wrap gap-3 mt-3">
                                    {countryInfo.capital && (
                                        <div className="flex items-center gap-1.5 bg-white/15 rounded-full px-3 py-1 text-xs">
                                            <MapPin className="w-3 h-3" />
                                            <span>Capital: {countryInfo.capital}</span>
                                        </div>
                                    )}
                                    {countryInfo.currencies && (
                                        <div className="flex items-center gap-1.5 bg-white/15 rounded-full px-3 py-1 text-xs">
                                            <DollarSign className="w-3 h-3" />
                                            <span>Currency: {countryInfo.currencies}</span>
                                        </div>
                                    )}
                                    {countryInfo.languages && (
                                        <div className="flex items-center gap-1.5 bg-white/15 rounded-full px-3 py-1 text-xs">
                                            <Users className="w-3 h-3" />
                                            <span>Language: {countryInfo.languages}</span>
                                        </div>
                                    )}
                                </div>
                            )}
                            {weatherData && (
                                <div className="flex items-center gap-4 mt-5 pt-4 border-t border-white/20">
                                    <div className="text-4xl">{weatherData.icon}</div>
                                    <div>
                                        <div className="text-3xl font-bold">{weatherData.temperature}°C</div>
                                        <div className="text-sm text-white/70">Feels like {weatherData.feelsLike}°C · {weatherData.description}</div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </Card>
            )}

            {/* === CURRENT CONDITIONS CARD === */}
            {weatherData && destinationCoords && (
                <Card className="rounded-3xl shadow-lg">
                    <CardHeader className="pb-3">
                        <CardTitle className="flex items-center space-x-2 text-base font-medium">
                            <Sun className="w-4 h-4 text-yellow-500" />
                            <span>Current Conditions</span>
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <div className="flex items-center gap-3 p-3 rounded-2xl bg-blue-50 border border-blue-100">
                                <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center">
                                    <Waves className="w-5 h-5 text-blue-600" />
                                </div>
                                <div>
                                    <p className="text-xs text-muted-foreground">Humidity</p>
                                    <p className="text-sm font-semibold">{weatherData.humidity}%</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-3 p-3 rounded-2xl bg-emerald-50 border border-emerald-100">
                                <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center">
                                    <Navigation className="w-5 h-5 text-emerald-600" />
                                </div>
                                <div>
                                    <p className="text-xs text-muted-foreground">Wind Speed</p>
                                    <p className="text-sm font-semibold">{weatherData.windSpeed} km/h</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-3 p-3 rounded-2xl bg-orange-50 border border-orange-100">
                                <div className="w-10 h-10 rounded-xl bg-orange-100 flex items-center justify-center">
                                    <TrendingUp className="w-5 h-5 text-orange-600" />
                                </div>
                                <div>
                                    <p className="text-xs text-muted-foreground">Feels Like</p>
                                    <p className="text-sm font-semibold">{weatherData.feelsLike}°C</p>
                                </div>
                            </div>
                            {weatherData.visibility != null && (
                                <div className="flex items-center gap-3 p-3 rounded-2xl bg-purple-50 border border-purple-100">
                                    <div className="w-10 h-10 rounded-xl bg-purple-100 flex items-center justify-center">
                                        <Search className="w-5 h-5 text-purple-600" />
                                    </div>
                                    <div>
                                        <p className="text-xs text-muted-foreground">Visibility</p>
                                        <p className="text-sm font-semibold">{weatherData.visibility} km</p>
                                    </div>
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* === 7-DAY FORECAST CAROUSEL === */}
            {weatherData && weatherData.forecast.length > 0 && (
                <Card className="rounded-3xl shadow-lg">
                    <CardHeader className="pb-3">
                        <CardTitle className="flex items-center space-x-2 text-base font-medium">
                            <Calendar className="w-4 h-4 text-blue-500" />
                            <span>7-Day Forecast</span>
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="flex gap-3 overflow-x-auto pb-2 -mx-1 px-1">
                            {weatherData.forecast.map((day, i) => (
                                <div key={i} className="flex-shrink-0 w-28 text-center p-3 rounded-2xl bg-white shadow-md border hover:shadow-lg transition-shadow">
                                    <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{day.dayName}</div>
                                    <div className="text-2xl my-2">{day.icon}</div>
                                    <div className="text-xs text-muted-foreground mb-1">{day.description}</div>
                                    <div className="text-sm font-bold">{day.tempMax}°</div>
                                    <div className="text-xs text-muted-foreground">{day.tempMin}°</div>
                                </div>
                            ))}
                        </div>
                        {travelInsights.length > 0 && (
                            <div className="mt-4 p-4 rounded-2xl bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-100">
                                <h4 className="text-sm font-medium text-blue-800 mb-2 flex items-center gap-1.5">
                                    <Zap className="w-3.5 h-3.5" />
                                    Travel Insights
                                </h4>
                                <div className="space-y-1">
                                    {travelInsights.map((insight, i) => (
                                        <p key={i} className="text-xs text-blue-700">{insight}</p>
                                    ))}
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>
            )}

            {/* === ATTRACTIONS === */}
            {attractions.length > 0 && (
                <Card className="rounded-3xl shadow-lg">
                    <CardHeader className="pb-3">
                        <CardTitle className="flex items-center space-x-2 text-base font-medium">
                            <Compass className="w-4 h-4 text-emerald-500" />
                            <span>Top Attractions</span>
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                            {attractions.slice(0, 6).map((att, i) => (
                                <div key={i} className="p-4 rounded-2xl border bg-white shadow-sm hover:shadow-md transition-shadow">
                                    <h4 className="text-sm font-medium truncate">{att.name}</h4>
                                    <div className="flex items-center gap-1 mt-1.5">
                                        <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                                            {att.kinds.split(',')[0]}
                                        </Badge>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* === LOCAL NEWS === */}
            {newsArticles.length > 0 && (
                <Card className="rounded-3xl shadow-lg mt-4 border-slate-200">
                    <CardHeader className="pb-3">
                        <CardTitle className="flex items-center space-x-2 text-base font-medium">
                            <span className="p-1.5 bg-blue-100 text-blue-600 rounded-md"><Zap size={16} /></span>
                            <span>Local News in {locationInput.split(',')[0]}</span>
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {newsArticles.map((news, i) => (
                                <a key={i} href={news.url} target="_blank" rel="noopener noreferrer" className="block group">
                                    <div className="border border-slate-200 rounded-xl overflow-hidden bg-white hover:shadow-md transition-all duration-300 h-full flex flex-col">
                                        <div className="h-32 bg-slate-200 overflow-hidden relative">
                                            {news.image ? (
                                                <img src={news.image} alt={news.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center text-slate-400">
                                                    <Zap size={24} />
                                                </div>
                                            )}
                                            <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-2">
                                                <span className="text-white text-xs font-medium">{news.source}</span>
                                            </div>
                                        </div>
                                        <div className="p-4 flex-1 flex flex-col">
                                            <h4 className="font-medium text-slate-800 text-sm line-clamp-2 mb-2 group-hover:text-blue-600 transition-colors">{news.title}</h4>
                                            <p className="text-xs text-slate-500 line-clamp-2 mt-auto">{news.description}</p>
                                        </div>
                                    </div>
                                </a>
                            ))}
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* === FALLBACK: Weather unavailable === */}
            {destinationCoords && !weatherData && !isLoadingDestination && (
                <Card className="rounded-3xl border-dashed">
                    <CardContent className="py-6 text-center">
                        <Sun className="w-8 h-8 mx-auto text-muted-foreground/40 mb-2" />
                        <p className="text-sm text-muted-foreground">Weather data unavailable for this destination.</p>
                        <p className="text-xs text-muted-foreground mt-1">Try selecting the destination again.</p>
                    </CardContent>
                </Card>
            )}

            {isLoadingDestination && (
                <Card className="rounded-3xl">
                    <CardContent className="py-8 text-center">
                        <RefreshCw className="w-6 h-6 mx-auto text-muted-foreground animate-spin mb-2" />
                        <p className="text-sm text-muted-foreground">Loading destination data...</p>
                    </CardContent>
                </Card>
            )}

            {/* Mood Selection (Keep original) */}
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center space-x-2">
                        <Heart className="w-5 h-5" />
                        <span>Select Your Mood</span>
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
                        {/* Mood buttons - Original simpler style */}
                        {moods.map((mood) => {
                            const Icon = mood.icon;
                            return (
                                <button
                                    key={mood.id}
                                    onClick={() => handleMoodChange(mood.id)}
                                    className={`
                                        p-4 rounded-lg text-center transition-all hover:scale-105
                    ${
                        selectedMood === mood.id
                            ? `${mood.color} ring-2 ring-current ring-opacity-30` // Original selected style
                            : "bg-muted text-muted-foreground hover:bg-accent"
                    }
                  `}
                                    aria-label={`Select ${mood.label} mood`}
                                >
                                    <Icon className="w-6 h-6 mx-auto mb-2" />
                                    <div className="text-sm">{mood.label}</div>
                                </button>
                            );
                        })}
                    </div>
                </CardContent>
            </Card>

            {/* --- MODIFIED: Day Selection and Action Buttons --- */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                {" "}
                {/* Adjusted gap */}
                {/* Day Select */}
                <Select value={selectedDay} onValueChange={setSelectedDay}>
                    <SelectTrigger className="w-20 sm:min-w-[120px]">
                        {" "}
                        {/* Adjusted width */}
                        <SelectValue placeholder="Select Day" />
                    </SelectTrigger>
                    <SelectContent>
                        {Array.from(
                            { length: numDays },
                            (_, i) => `day${i + 1}`,
                        ).map((dayKey) => (
                            <SelectItem key={dayKey} value={dayKey}>
                                {`Day ${dayKey.replace("day", "")}`}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                {/* Action Buttons Group - Use flex wrap */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:w-auto">
                    {/* Optional: Button to Reshuffle Activities */}
                    <Button
                        onClick={reshuffleActivities}
                        variant="outline"
                        disabled={isLoading}
                        className="sm:w-auto px-4" // Standard padding, auto width on larger screens
                        size="sm" // Standard button size
                    >
                        <RefreshCw className="w-4 h-4 mr-2" />
                        Reshuffle activities {/* Shorter text */}
                    </Button>
                </div>
            </div>

            {/* Itinerary Display (Keep original) */}
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center space-x-2">
                        <Calendar className="w-5 h-5" />

                        <span>
                            {getCurrentItinerary()?.title ||
                                `Itinerary - ${selectedDay.replace(
                                    "day",
                                    "Day ",
                                )}`}
                        </span>
                    </CardTitle>

                    <CardDescription>
                        {(getCurrentItinerary()?.activities?.length || 0) > 0
                            ? `Plan for your ${selectedMood} mood in ${locationInput}${
                                  budgetInput ? ` (Budget: ${budgetInput})` : ""
                              }`
                            : "No activities planned. Enter details above & generate an AI plan!"}
                    </CardDescription>

                    {liveAiItinerary.length > 0 && (
                        <div className="mt-4">
                            <Badge className="bg-green-100 text-green-700">
                                🤖 AI Live Updates Active
                            </Badge>
                        </div>
                    )}
                </CardHeader>

                <CardContent>
                    <div className="space-y-4">
                        {/* AI UPDATED ACTIVITIES */}

                        {/* EMPTY STATE */}

                        {!getCurrentItinerary()?.activities?.length ? (
                            <p className="text-center text-muted-foreground py-8">
                                No activities to display for this day.
                            </p>
                        ) : (
                            <>
                                {(liveAiItinerary.length > 0
                                    ? liveAiItinerary
                                    : getCurrentItinerary().activities
                                ).map((activity: Activity, index: number) => {
                                    const Icon = getActivityIcon(activity.type);

                                    const isBookable = activity.bookable;

                                    const itemKey = `${activity.title}-${activity.time}-${index}`;

                                    return (
                                        <div
                                            key={itemKey}
                                            className="flex items-start space-x-4 p-4 rounded-lg border hover:bg-accent/50 transition-colors"
                                        >
                                            {/* ICON */}

                                            <div className="flex-shrink-0">
                                                <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
                                                    <Icon className="w-5 h-5 text-primary" />
                                                </div>
                                            </div>

                                            {/* CONTENT */}

                                            <div className="flex-1 space-y-2">
                                                <div className="flex items-center justify-between">
                                                    <h4 className="font-medium">
                                                        {activity.title}
                                                    </h4>

                                                    <div className="flex items-center space-x-2">
                                                        <Badge
                                                            variant="secondary"
                                                            className="text-xs"
                                                        >
                                                            {activity.type}
                                                        </Badge>

                                                        <span className="text-sm text-muted-foreground">
                                                            {activity.time}
                                                        </span>
                                                    </div>
                                                </div>

                                                <p className="text-sm text-muted-foreground">
                                                    {activity.description}
                                                </p>

                                                {/* DETAILS */}

                                                <div className="flex items-center justify-between">
                                                    <div className="flex items-center space-x-4 text-xs text-muted-foreground">
                                                        <div className="flex items-center space-x-1">
                                                            <Clock className="w-3 h-3" />

                                                            <span>
                                                                {
                                                                    activity.duration
                                                                }
                                                            </span>
                                                        </div>

                                                        {activity.location && (
                                                            <div className="flex items-center space-x-1">
                                                                <MapPin className="w-3 h-3" />

                                                                <span>
                                                                    {
                                                                        activity.location
                                                                    }
                                                                </span>
                                                            </div>
                                                        )}

                                                        {activity.rating !=
                                                            null && (
                                                            <div className="flex items-center space-x-1">
                                                                <Star className="w-3 h-3 text-yellow-500 fill-current" />

                                                                <span>
                                                                    {
                                                                        activity.rating
                                                                    }
                                                                </span>
                                                            </div>
                                                        )}

                                                        {activity.localGuide && (
                                                            <div className="flex items-center space-x-1">
                                                                <Users className="w-3 h-3" />

                                                                <span>
                                                                    Guide:{" "}
                                                                    {
                                                                        activity.localGuide
                                                                    }
                                                                </span>
                                                            </div>
                                                        )}
                                                    </div>

                                                    {activity.price != null && (
                                                        <div className="flex items-center space-x-1 font-medium text-primary">
                                                            <IndianRupee className="w-4 h-4" />

                                                            <span>
                                                                {activity.price ===
                                                                0
                                                                    ? "Free"
                                                                    : activity.price.toLocaleString()}
                                                            </span>
                                                        </div>
                                                    )}
                                                </div>

                                                {/* ACTIONS */}

                                                {isBookable && (
                                                    <div className="flex items-center space-x-2 pt-2">
                                                        <Button
                                                            size="sm"
                                                            onClick={() =>
                                                                bookActivity(
                                                                    activity,
                                                                )
                                                            }
                                                            className="flex-1"
                                                        >
                                                            <CreditCard className="w-4 h-4 mr-2" />
                                                            Book Now
                                                        </Button>

                                                        <Button
                                                            size="sm"
                                                            variant="outline"
                                                            onClick={() =>
                                                                handleAddToCart(
                                                                    activity,
                                                                )
                                                            }
                                                        >
                                                            <Plus className="w-4 h-4 mr-2" />
                                                            Add Cart
                                                        </Button>

                                                        <Button
                                                            size="sm"
                                                            variant="outline"
                                                            onClick={() =>
                                                                viewOnMap(
                                                                    activity,
                                                                )
                                                            }
                                                        >
                                                            <Map className="w-4 h-4" />
                                                        </Button>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </>
                        )}
                    </div>
                </CardContent>
            </Card>

            {/* Map Dialog */}
            <Dialog open={isMapOpen} onOpenChange={setIsMapOpen}>
                <DialogContent className="max-w-md">
                    {/* ... Map Dialog Content ... */}
                    <DialogHeader>
                        <DialogTitle>Location & Map</DialogTitle>
                        <DialogDescription>
                            View location details and get directions
                        </DialogDescription>
                    </DialogHeader>
                    <MapView activity={selectedLocation} />
                </DialogContent>
            </Dialog>

            {/* Payment Checkout */}
            <PaymentCheckout
                isOpen={isPaymentOpen}
                onClose={() => setIsPaymentOpen(false)}
            />
        </div>
    );
}

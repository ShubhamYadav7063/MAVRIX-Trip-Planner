import React, { useState, useEffect } from 'react';
import { Card } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Calendar, MapPin, Users, Search, Plane, Train, Bus, Building } from 'lucide-react';
import FlightResults from './FlightResults';
import HotelResults from './HotelResults';
import TrainResults from './TrainResults';
import BusResults from './BusResults';
import { useTravelContext } from '../contexts/TravelContext';

export default function BookingInterface() {
  const { state, updateState } = useTravelContext();
  const [searchMode, setSearchMode] = useState<'flights' | 'trains' | 'buses' | 'hotels'>(state.transportType || 'flights');
  const [showResults, setShowResults] = useState(false);
  const [sortPreference, setSortPreference] = useState<'none' | 'fastest' | 'cheapest'>('none');

  useEffect(() => {
    const handleTriggerSearch = (e: any) => {
      setShowResults(true);
      if (e.detail?.sort) {
        setSortPreference(e.detail.sort);
      }
    };
    window.addEventListener('triggerBookingSearch', handleTriggerSearch);
    return () => window.removeEventListener('triggerBookingSearch', handleTriggerSearch);
  }, []);

  const handleSearch = () => {
    setShowResults(true);
  };

  const handleModeChange = (mode: 'flights' | 'trains' | 'buses' | 'hotels') => {
    setSearchMode(mode);
    setShowResults(false); // Reset results when switching modes
  };

  const isRoundTrip = !!state.returnDate;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Book Your Next Adventure</h1>
        <div className="text-sm text-gray-500">
          Get the best deals on flights, trains, buses, and hotels
        </div>
      </div>

      {/* AI Smart Recommendations Bar */}
      <div className="bg-indigo-50 border border-indigo-100 rounded-lg p-3 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-3">
          <div className="bg-indigo-100 p-2 rounded-full text-indigo-600">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
          </div>
          <div>
            <span className="font-semibold text-indigo-900 text-sm">AI Smart Recommendations</span>
            <p className="text-xs text-indigo-700">Copilot suggests best fares and fastest routes for {state.destination}.</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button 
            onClick={() => window.dispatchEvent(new CustomEvent('openAIChat', { detail: { prompt: `Find the best value travel options to ${state.destination || 'my destination'}.` } }))}
            className="text-xs font-semibold bg-white text-indigo-600 px-3 py-1 rounded-full border border-indigo-100 cursor-pointer hover:bg-indigo-50"
          >
            Best Value
          </button>
          <button 
            onClick={() => window.dispatchEvent(new CustomEvent('openAIChat', { detail: { prompt: `Find the fastest travel routes to ${state.destination || 'my destination'}.` } }))}
            className="text-xs font-semibold bg-white text-indigo-600 px-3 py-1 rounded-full border border-indigo-100 cursor-pointer hover:bg-indigo-50"
          >
            Fastest
          </button>
        </div>
      </div>

      {/* Search Card */}
      <Card className="p-6 bg-gradient-to-r from-blue-500 to-blue-600 text-white">
        <div className="flex items-center gap-4 mb-6">
          <Button
            variant={searchMode === 'flights' ? 'secondary' : 'ghost'}
            onClick={() => handleModeChange('flights')}
            className="flex items-center gap-2"
          >
            <Plane className="w-4 h-4" />
            Flights
          </Button>
          <Button
            variant={searchMode === 'trains' ? 'secondary' : 'ghost'}
            onClick={() => handleModeChange('trains')}
            className="flex items-center gap-2"
          >
            <Train className="w-4 h-4" />
            Trains
          </Button>
          <Button
            variant={searchMode === 'buses' ? 'secondary' : 'ghost'}
            onClick={() => handleModeChange('buses')}
            className="flex items-center gap-2"
          >
            <Bus className="w-4 h-4" />
            Buses
          </Button>
          <Button
            variant={searchMode === 'hotels' ? 'secondary' : 'ghost'}
            onClick={() => handleModeChange('hotels')}
            className="flex items-center gap-2"
          >
            <Building className="w-4 h-4" />
            Hotels
          </Button>
        </div>

        {/* Dynamic form based on search mode */}
        {searchMode === 'hotels' ? (
          // Hotel search form
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">City/Destination</label>
              <div className="relative">
                <MapPin className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                <Input
                  value={state.destination}
                  onChange={(e) => updateState({ destination: e.target.value })}
                  className="pl-10 bg-white text-gray-900"
                  placeholder="Enter city or hotel name"
                />
              </div>
              <div className="text-xs text-blue-100 h-4">Search hotels in your destination</div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Check-in Date</label>
              <div className="relative">
                <Calendar className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                <Input
                  type="date"
                  value={state.departureDate}
                  onChange={(e) => updateState({ departureDate: e.target.value })}
                  className="pl-10 bg-white text-gray-900"
                />
              </div>
              <div className="text-xs text-blue-100 h-4"></div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Check-out Date</label>
              <div className="relative">
                <Calendar className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                <Input
                  type="date"
                  value={state.returnDate}
                  onChange={(e) => updateState({ returnDate: e.target.value })}
                  className="pl-10 bg-white text-gray-900"
                />
              </div>
              <div className="text-xs text-blue-100 h-4"></div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Guests & Rooms</label>
              <Select value={state.travelers.toString()} onValueChange={(val) => updateState({ travelers: parseInt(val) })}>
                <SelectTrigger className="bg-white text-gray-900">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4" />
                    <SelectValue />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1 Guest, 1 Room</SelectItem>
                  <SelectItem value="2">2 Guests, 1 Room</SelectItem>
                  <SelectItem value="3">3 Guests, 1 Room</SelectItem>
                  <SelectItem value="4">4 Guests, 2 Rooms</SelectItem>
                </SelectContent>
              </Select>
              <div className="text-xs text-blue-100 h-4"></div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Max Budget (₹)</label>
              <div className="relative">
                <Input
                  type="number"
                  value={state.budget || ''}
                  onChange={(e) => updateState({ budget: parseInt(e.target.value) || 0 })}
                  className="bg-white text-gray-900"
                  placeholder="e.g. 5000"
                />
              </div>
              <div className="text-xs text-blue-100 h-4">Optional</div>
            </div>
          </div>
        ) : (
          // Flight/Train/Bus search form
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">From</label>
              <div className="relative">
                <MapPin className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                <Input
                  value={state.fromLocation}
                  onChange={(e) => updateState({ fromLocation: e.target.value })}
                  className="pl-10 bg-white text-gray-900"
                  placeholder="Departure city"
                />
              </div>
              <div className="text-xs text-blue-100 h-4">
                {searchMode === 'flights' && (state.fromLocation ? `${state.fromLocation.substring(0,3).toUpperCase()} Airport` : 'Departure Airport')}
                {searchMode === 'trains' && (state.fromLocation ? `${state.fromLocation.substring(0,4).toUpperCase()} Station` : 'Departure Station')}
                {searchMode === 'buses' && (state.fromLocation ? `${state.fromLocation.substring(0,3).toUpperCase()} Bus Terminal` : 'Departure Bus Terminal')}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">To</label>
              <div className="relative">
                <MapPin className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                <Input
                  value={state.destination}
                  onChange={(e) => updateState({ destination: e.target.value })}
                  className="pl-10 bg-white text-gray-900"
                  placeholder="Destination city"
                />
              </div>
              <div className="text-xs text-blue-100 h-4">
                {searchMode === 'flights' && (state.destination ? `${state.destination.substring(0,3).toUpperCase()} Airport` : 'Arrival Airport')}
                {searchMode === 'trains' && (state.destination ? `${state.destination.substring(0,4).toUpperCase()} Station` : 'Arrival Station')}
                {searchMode === 'buses' && (state.destination ? `${state.destination.substring(0,3).toUpperCase()} Bus Depot` : 'Arrival Bus Depot')}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">
                {searchMode === 'flights' ? 'Departure Date' : 
                 searchMode === 'trains' ? 'Journey Date' : 'Travel Date'}
              </label>
              <div className="relative">
                <Calendar className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                <Input
                  type="date"
                  value={state.departureDate}
                  onChange={(e) => updateState({ departureDate: e.target.value })}
                  className="pl-10 bg-white text-gray-900"
                />
              </div>
              <div className="text-xs text-blue-100 h-4"></div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">
                {searchMode === 'buses' ? 'Return Date (Optional)' : 'Return Date'}
              </label>
              <div className="relative">
                <Calendar className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                <Input
                  type="date"
                  value={state.returnDate}
                  onChange={(e) => updateState({ returnDate: e.target.value })}
                  className="pl-10 bg-white text-gray-900"
                  placeholder="Return date (optional)"
                />
              </div>
              <div className="text-xs text-blue-100 h-4"></div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">
                {searchMode === 'flights' ? 'Passengers & Class' :
                 searchMode === 'trains' ? 'Passengers & Class' : 'Passengers'}
              </label>
              <Select value={state.travelers.toString()} onValueChange={(val) => updateState({ travelers: parseInt(val) })}>
                <SelectTrigger className="bg-white text-gray-900">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4" />
                    <SelectValue />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  {searchMode === 'flights' && (
                    <>
                      <SelectItem value="1">1 Traveler, {state.classType}</SelectItem>
                      <SelectItem value="2">2 Travelers, {state.classType}</SelectItem>
                      <SelectItem value="3">3 Travelers, {state.classType}</SelectItem>
                      <SelectItem value="4">4 Travelers, {state.classType}</SelectItem>
                    </>
                  )}
                  {searchMode === 'trains' && (
                    <>
                      <SelectItem value="1">1 Passenger</SelectItem>
                      <SelectItem value="2">2 Passengers</SelectItem>
                      <SelectItem value="3">3 Passengers</SelectItem>
                      <SelectItem value="4">4 Passengers</SelectItem>
                    </>
                  )}
                  {searchMode === 'buses' && (
                    <>
                      <SelectItem value="1">1 Passenger</SelectItem>
                      <SelectItem value="2">2 Passengers</SelectItem>
                      <SelectItem value="3">3 Passengers</SelectItem>
                      <SelectItem value="4">4 Passengers</SelectItem>
                    </>
                  )}
                </SelectContent>
              </Select>
              <div className="text-xs text-blue-100 h-4"></div>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between mt-6">
          <div className="flex gap-4 flex-wrap">
            {searchMode === 'flights' && (
              <>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="rounded" />
                  Special Fares (Optional)
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="rounded" />
                  Defence Personnel
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="rounded" />
                  Students
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="rounded" />
                  Senior Citizens
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="rounded" />
                  Doctors & Nurses
                </label>
              </>
            )}
            {searchMode === 'trains' && (
              <>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="rounded" />
                  Senior Citizens
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="rounded" />
                  Persons with Disability
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="rounded" />
                  Tatkal Booking
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="rounded" />
                  Premium Tatkal
                </label>
              </>
            )}
            {searchMode === 'buses' && (
              <>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="rounded" />
                  AC Buses Only
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="rounded" />
                  Sleeper Buses
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="rounded" />
                  Government Buses
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="rounded" />
                  Live Tracking
                </label>
              </>
            )}
            {searchMode === 'hotels' && (
              <>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="rounded" />
                  Free Cancellation
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="rounded" />
                  Pay at Hotel
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="rounded" />
                  Free WiFi
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="rounded" />
                  Swimming Pool
                </label>
              </>
            )}
          </div>

          <Button 
            onClick={handleSearch}
            className="bg-orange-500 hover:bg-orange-600 text-white px-8 py-3 font-semibold"
          >
            <Search className="w-4 h-4 mr-2" />
            {searchMode === 'hotels' ? 'SEARCH HOTELS' : 
             searchMode === 'trains' ? 'SEARCH TRAINS' :
             searchMode === 'buses' ? 'SEARCH BUSES' : 'SEARCH FLIGHTS'}
          </Button>
        </div>

        <div className="text-center mt-4">
          <span className="text-sm text-blue-100">
            Save Lowest up to 40% OFF*
          </span>
        </div>
      </Card>

      {/* Results Section */}
      {showResults ? (
        <div className="mt-8">
          {searchMode === 'flights' && <FlightResults fromCity={state.fromLocation} toCity={state.destination} isRoundTrip={isRoundTrip} sortPref={sortPreference} />}
          {searchMode === 'hotels' && <HotelResults city={state.destination} budget={state.budget} />}
          {searchMode === 'trains' && <TrainResults fromCity={state.fromLocation} toCity={state.destination} isRoundTrip={isRoundTrip} sortPref={sortPreference} />}
          {searchMode === 'buses' && <BusResults fromCity={state.fromLocation} toCity={state.destination} isRoundTrip={isRoundTrip} sortPref={sortPreference} />}
        </div>
      ) : null}
    </div>
  );
}
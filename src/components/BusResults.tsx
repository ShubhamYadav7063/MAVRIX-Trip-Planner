import React, { useState } from 'react';
import { Card } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Bus, Clock, MapPin, Wifi, Snowflake } from 'lucide-react';
import BusSeatSelection from './BusSeatSelection';
import { useTravelContext } from '../contexts/TravelContext';

interface BusResultsProps {
  fromCity: string;
  toCity: string;
  isRoundTrip?: boolean;
  sortPref?: 'none' | 'fastest' | 'cheapest';
}

const amenityIcons = {
  'AC': Snowflake,
  'WiFi': Wifi,
  'Charging Point': MapPin,
  'Sleeper': Bus,
  'Blanket': Bus,
};

export default function BusResults({ fromCity, toCity, isRoundTrip = false, sortPref = 'none' }: BusResultsProps) {
  const { state } = useTravelContext();
  const [selectedBus, setSelectedBus] = useState<any>(null);
  const [showSeatSelection, setShowSeatSelection] = useState(false);

  const fromCode = (fromCity || 'DEL').substring(0, 3).toUpperCase();
  const toCode = (toCity || 'BOM').substring(0, 3).toUpperCase();

  // Calculate Dates
  const depDateObj = new Date(state.departureDate || new Date());
  const retDateObj = state.returnDate ? new Date(state.returnDate) : new Date(depDateObj.getTime() + (state.numDays || 3) * 24 * 60 * 60 * 1000);
  
  const depDateStr = depDateObj.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  const retDateStr = retDateObj.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

  let mockBuses = [
    {
      id: 1,
      operator: 'IntrCity SmartBus',
      busType: 'A/C Sleeper (2+1)',
      departure: '21:30',
      arrival: '11:45',
      duration: '14h 15m',
      rating: 4.5,
      reviews: 128,
      amenities: ['WiFi', 'Blanket', 'Charging Point'],
      price: 1450,
      originalPrice: 1800,
      seats: '12 seats left',
      date: depDateStr,
    },
    {
      id: 2,
      operator: 'Zingbus',
      busType: 'Volvo Multi-Axle A/C Semi Sleeper',
      departure: '22:15',
      arrival: '10:30',
      duration: '12h 15m',
      rating: 4.2,
      reviews: 84,
      amenities: ['Blanket'],
      price: 1850,
      originalPrice: null,
      seats: '4 seats left',
      date: depDateStr,
    },
    {
      id: 4,
      operator: 'State Transport',
      busType: 'Non A/C Seater',
      departure: '18:00',
      arrival: '10:00',
      duration: '16h 00m',
      rating: 3.5,
      reviews: 45,
      amenities: [],
      price: 850,
      originalPrice: 1000,
      seats: '22 seats left',
      date: depDateStr,
    },
  ];

  if (sortPref === 'fastest') {
    mockBuses.sort((a, b) => {
      const getMins = (d: string) => {
        const h = parseInt(d.match(/(\d+)h/)?.[1] || '0');
        const m = parseInt(d.match(/(\d+)m/)?.[1] || '0');
        return h * 60 + m;
      };
      return getMins(a.duration) - getMins(b.duration);
    });
  } else if (sortPref === 'cheapest') {
    mockBuses.sort((a, b) => a.price - b.price);
  }

  if (isRoundTrip) {
    mockBuses.push({
      id: 3,
      operator: 'Volvo Travels',
      busType: 'AC Semi-Sleeper',
      departure: '18:00',
      arrival: '08:30',
      duration: '14h 30m',
      amenities: ['AC', 'Charging Point'],
      seats: '12 seats left',
      price: 2100,
      originalPrice: 2500,
      rating: 4.0,
      date: retDateStr,
    });
  }

  const handleBookBus = (bus: any) => {
    setSelectedBus(bus);
    setShowSeatSelection(true);
  };
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">
          {isRoundTrip ? `${fromCode} ⇄ ${toCode} Round Trip Buses` : `${fromCode} → ${toCode} Buses`}
        </h2>
        <div className="text-sm text-gray-500">
          Showing {mockBuses.length} results
        </div>
      </div>

      {mockBuses.map((bus) => (
        <Card key={bus.id} className="p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-6 flex-1">
              {/* Bus Icon and Details */}
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
                  <Bus className="w-5 h-5 text-orange-600" />
                </div>
                <div>
                  <div className="font-semibold">{bus.operator}</div>
                  <div className="text-sm text-gray-500">{bus.busType}</div>
                </div>
              </div>

              {/* Bus Details */}
              <div className="flex items-center gap-8 flex-1">
                <div className="flex flex-col">
                  <span className="text-xs text-orange-600 font-medium mb-1">{bus.date}</span>
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-gray-400" />
                    <span className="font-semibold">{bus.departure}</span>
                    <span className="text-gray-400">-</span>
                    <span className="font-semibold">{bus.arrival}</span>
                  </div>
                </div>
                
                <div className="text-sm text-gray-600">
                  {bus.duration}
                </div>
                
                <div className="flex gap-2">
                  {bus.amenities.map((amenity, index) => {
                    const Icon = amenityIcons[amenity as keyof typeof amenityIcons] || MapPin;
                    return (
                      <Badge key={index} variant="secondary" className="text-xs flex items-center gap-1">
                        <Icon className="w-3 h-3" />
                        {amenity}
                      </Badge>
                    );
                  })}
                </div>
                
                <div className="text-sm text-green-600">
                  {bus.seats}
                </div>
              </div>
            </div>

            {/* Price and Book */}
            <div className="text-right space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-2xl font-bold">₹{bus.price.toLocaleString()}</span>
                {bus.originalPrice && (
                  <span className="text-sm text-gray-500 line-through">
                    ₹{bus.originalPrice.toLocaleString()}
                  </span>
                )}
              </div>
              
              <Button 
                onClick={() => handleBookBus(bus)}
                className="bg-purple-600 hover:bg-purple-700 text-white px-6"
              >
                Book Now
              </Button>
              
              <div className="text-xs text-gray-500 flex items-center gap-1">
                ⭐ {bus.rating}
              </div>
            </div>
          </div>
        </Card>
      ))}

      {/* Load more */}
      <div className="text-center pt-4">
        <Button variant="outline" className="px-8">
          Load More Buses
        </Button>
      </div>

      {/* Seat Selection Modal */}
      {selectedBus && (
        <BusSeatSelection
          isOpen={showSeatSelection}
          onClose={() => setShowSeatSelection(false)}
          bus={selectedBus}
        />
      )}
    </div>
  );
}
import React, { createContext, useContext, useState, ReactNode } from 'react';

export interface TravelState {
  destination: string;
  fromLocation: string;
  departureDate: string;
  returnDate: string;
  travelers: number;
  budget: number;
  classType: string;
  transportType: string;
  mood: string;
  numDays: number;
  itinerary: any;
  bookings: any[];
  manualExpenses: Array<{
    id: string;
    amount: number;
    category: string;
    description: string;
    date: string;
  }>;
}

export interface TravelContextType {
  state: TravelState;
  updateState: (updates: Partial<TravelState>) => void;
  setDestination: (destination: string) => void;
  setDates: (departure: string, returnDate: string) => void;
  setBudget: (budget: number) => void;
  setTravelers: (travelers: number) => void;
  setTransportAndClass: (transport: string, classType: string) => void;
}

const defaultState: TravelState = {
  destination: 'Tokyo',
  fromLocation: 'Delhi',
  departureDate: new Date().toISOString().split('T')[0],
  returnDate: '',
  travelers: 1,
  budget: 50000,
  classType: 'Economy',
  transportType: 'flights',
  mood: 'explorer',
  numDays: 3,
  itinerary: {},
  bookings: [],
  manualExpenses: []
};

const TravelContext = createContext<TravelContextType | undefined>(undefined);

export function TravelProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<TravelState>(defaultState);

  const updateState = (updates: Partial<TravelState>) => {
    setState(prev => ({ ...prev, ...updates }));
    
    // Also dispatch a global event just in case legacy components need it
    window.dispatchEvent(new CustomEvent('plannerContextUpdate', { 
      detail: { ...state, ...updates } 
    }));
  };

  const setDestination = (destination: string) => updateState({ destination });
  const setDates = (departureDate: string, returnDate: string) => updateState({ departureDate, returnDate });
  const setBudget = (budget: number) => updateState({ budget });
  const setTravelers = (travelers: number) => updateState({ travelers });
  const setTransportAndClass = (transportType: string, classType: string) => updateState({ transportType, classType });

  return (
    <TravelContext.Provider value={{
      state,
      updateState,
      setDestination,
      setDates,
      setBudget,
      setTravelers,
      setTransportAndClass
    }}>
      {children}
    </TravelContext.Provider>
  );
}

export function useTravelContext() {
  const context = useContext(TravelContext);
  if (context === undefined) {
    throw new Error('useTravelContext must be used within a TravelProvider');
  }
  return context;
}

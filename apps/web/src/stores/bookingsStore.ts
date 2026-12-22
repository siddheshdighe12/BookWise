import { create } from 'zustand';
import { ApiClient } from '@/lib/api';

export interface BookingItem {
  id: string;
  bookingNumber: string;
  status: 'pending' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'expired';
  startTs: string;
  endTs: string;
  totalAmount: number;
  customerAddress: string;
  notes?: string | null;
  cancellationReason?: string | null;
  cancelledByRole?: 'CUSTOMER' | 'PROVIDER' | 'ADMIN' | null;
  cancelledByName?: string | null;
  service: {
    id: string;
    title: string;
    durationMinutes: number;
    price: number;
  };
  provider: {
    id: string;
    businessName: string;
    address: string;
    city: string;
    ratingAverage: number;
  };
  customer?: {
    name: string;
    phone?: string | null;
  };
  payment?: {
    status: string;
    amount?: number;
    invoiceNumber?: string | null;
  } | null;
}

interface BookingsState {
  bookings: BookingItem[];
  loading: boolean;
  error: string | null;
  lastFetchedAt: number | null;

  fetchBookings: () => Promise<void>;
  clearBookings: () => void;
  updateBookingLocal: (id: string, patch: Partial<BookingItem>) => void;
}

export const useBookingsStore = create<BookingsState>((set) => ({
  bookings: [],
  loading: false,
  error: null,
  lastFetchedAt: null,

  fetchBookings: async () => {
    set({ loading: true, error: null });
    try {
      const res = await ApiClient.get<BookingItem[]>('/bookings/my');
      if (res.success && Array.isArray(res.data)) {
        set({
          bookings: res.data,
          loading: false,
          error: null,
          lastFetchedAt: Date.now(),
        });
      } else {
        set({
          bookings: [],
          loading: false,
          error: res.error?.message || 'Unable to load bookings.',
        });
      }
    } catch (err: any) {
      set({
        bookings: [],
        loading: false,
        error: err?.message || 'Unable to load bookings.',
      });
    }
  },

  clearBookings: () => {
    set({
      bookings: [],
      loading: false,
      error: null,
      lastFetchedAt: null,
    });
  },

  updateBookingLocal: (id, patch) => {
    set((state) => ({
      bookings: state.bookings.map((b) => (b.id === id ? { ...b, ...patch } : b)),
    }));
  },
}));

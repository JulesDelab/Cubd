// data/fakeData.ts

import type { Tables } from "../types/database";

export type FakeCar = Tables<"cars"> & {
  manufacturer: Tables<"manufacturers">;
};

export type FakeDrive = Tables<"drives"> & {
  car: FakeCar;
  rpm: number;
};

export const fakeManufacturers: Tables<"manufacturers">[] = [
  {
    id: "manufacturer-bmw",
    name: "BMW",
    slug: "bmw",
    created_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "manufacturer-toyota",
    name: "Toyota",
    slug: "toyota",
    created_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "manufacturer-porsche",
    name: "Porsche",
    slug: "porsche",
    created_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "manufacturer-mazda",
    name: "Mazda",
    slug: "mazda",
    created_at: "2026-01-01T00:00:00Z",
  },
];

export const fakeCars: FakeCar[] = [
  {
    id: "car-bmw-m3-2024",
    manufacturer_id: "manufacturer-bmw",
    model: "M3",
    generation: "G80",
    year: 2024,
    trim: "Competition",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    manufacturer: fakeManufacturers[0],
  },
  {
    id: "car-toyota-gr86-2024",
    manufacturer_id: "manufacturer-toyota",
    model: "GR86",
    generation: "ZN8",
    year: 2024,
    trim: "Premium",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    manufacturer: fakeManufacturers[1],
  },
  {
    id: "car-porsche-911-2024",
    manufacturer_id: "manufacturer-porsche",
    model: "911",
    generation: "992",
    year: 2024,
    trim: "Carrera S",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    manufacturer: fakeManufacturers[2],
  },
  {
    id: "car-mazda-mx5-2024",
    manufacturer_id: "manufacturer-mazda",
    model: "MX-5 Miata",
    generation: "ND",
    year: 2024,
    trim: "Club",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    manufacturer: fakeManufacturers[3],
  },
];

export const fakeDrives: FakeDrive[] = [
  {
    id: "drive-001",
    user_id: "fake-user",
    car_id: "car-bmw-m3-2024",
    date_driven: "2026-09-10",
    handling: 9,
    power: 10,
    sound: 8,
    comfort: 8,
    looks: 9,
    fuel_economy: 5,
    ownership_status: "borrowed",
    review:
      "Extremely capable and fast, with a great balance between performance and everyday usability.",
    photo_path: null,
    created_at: "2026-09-10T20:00:00Z",
    updated_at: "2026-09-10T20:00:00Z",
    car: fakeCars[0],
    rpm: 8167,
  },
  {
    id: "drive-002",
    user_id: "fake-user",
    car_id: "car-toyota-gr86-2024",
    date_driven: "2026-09-05",
    handling: 10,
    power: 7,
    sound: 8,
    comfort: 7,
    looks: 9,
    fuel_economy: 8,
    ownership_status: "borrowed",
    review:
      "Lightweight, engaging and easy to enjoy without needing huge speeds.",
    photo_path: null,
    created_at: "2026-09-05T20:00:00Z",
    updated_at: "2026-09-05T20:00:00Z",
    car: fakeCars[1],
    rpm: 8167,
  },
  {
    id: "drive-003",
    user_id: "fake-user",
    car_id: "car-porsche-911-2024",
    date_driven: "2026-08-28",
    handling: 10,
    power: 10,
    sound: 9,
    comfort: 8,
    looks: 10,
    fuel_economy: 7,
    ownership_status: "rented",
    review:
      "A seriously impressive combination of performance, precision and usability.",
    photo_path: null,
    created_at: "2026-08-28T20:00:00Z",
    updated_at: "2026-08-28T20:00:00Z",
    car: fakeCars[2],
    rpm: 9000,
  },
];

export const fakeProfile: Tables<"profiles"> = {
  user_id: "fake-user",
  username: "driver",
  display_name: "Driver",
  favorite_daily_id: "car-bmw-m3-2024",
  favorite_fun_id: "car-toyota-gr86-2024",
  is_admin: false,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-09-10T20:00:00Z",
};

export const fakeSearchResults = fakeCars;
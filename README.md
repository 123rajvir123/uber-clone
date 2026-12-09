# Uber clone

A ride-hailing demo in the shape of the Sheryians MERN masterclass: riders book a car, moto, or auto, a nearby captain accepts, and the trip starts with a 6-digit OTP.

Vercel deployment: https://uber-clone-omega-gilt.vercel.app (database setup pending; login and bookings require a persistent Postgres connection).

Maps and fares use OpenStreetMap, so the app runs without a Google Maps billing account. The Vercel deployment needs `DATABASE_URL` for a Postgres database before accounts and rides work. On your machine it uses a SQLite file.

## Run

```bash
cd uber-clone
npm install
npm run dev
```

Open http://127.0.0.1:5174

Use two browser windows.

| | Email | Password |
| --- | --- | --- |
| Rider | rider@uber.com | 123456 |
| Captain (white car) | captain@uber.com | 123456 |

Book UberGo between two Ajmer places, such as Ana Sagar Lake and Ajmer Sharif Dargah. The demo captain drives a car. Register another captain if you want moto or auto.

## Trip

1. Rider: Find a trip, pick UberGo, confirm.
2. Captain: Accept, type the OTP shown on the rider's phone, start.
3. Rider pays cash. Captain finishes the ride. Today's earnings update.

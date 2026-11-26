# CityPulse — Report. Respond. Resolve.
Full-stack smart-city incident platform (React + Node/Express + MongoDB + Socket.IO).

## Run
Backend (needs MongoDB Atlas for transactions):
  cd backend && npm install && cp .env.example .env   # edit MONGO_URI, JWT_SECRET
  npm run seed && npm run dev                          # http://localhost:5000
Frontend:
  cd frontend && npm install && cp .env.example .env
  npm run dev                                          # http://localhost:5173

## Seeded logins (after `npm run seed`)
  Authority: admin@citypulse.test / Admin@12345 (from backend/.env)
  Teams:     water@citypulse.test, roads@citypulse.test / Team@12345
  Citizens:  register in the UI
  Login page: pick Citizen / Admin / Response team first. Profile page: change password. "Forgot password?" sends an email
  (with no SMTP set, the email is printed in the backend console).

## Demo flow
1. Citizen: register -> Report (click map) -> see it under My reports
2. Second citizen: Nearby -> Confirm
3. Authority: Dashboard updates live -> open incident -> Verify -> Assign team
4. Team: accept -> open incident -> Post update -> Mark resolved
5. Everyone gets live notifications (bell + toast)

Backend uses MVC (see backend/README.md). Not included yet: Redis, BullMQ, automated tests.

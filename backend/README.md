# CityPulse Backend (MVC)

## Folder map (easy to read)
  src/models/       M = data shape + indexes (User, Incident, Assignment ...)
  src/controllers/  C = read the request, call a service, send the response
  src/services/     business rules (status changes, transactions, duplicates, notifications)
  src/routes/       URL -> middleware -> controller (no logic)
  src/middleware/   requireLogin, allowRoles, upload, errors
  src/sockets/      live updates (Socket.IO)
  src/utils/        ApiError, ApiResponse, asyncHandler, generateToken

Request path:  route -> requireLogin -> allowRoles -> controller -> service -> model -> database
(The "View" in this API is the JSON the React app shows.)

## Setup
1. npm install
2. cp .env.example .env   (use MongoDB Atlas: transactions need a replica set)
3. npm run seed && npm run dev

## Postman flow
1. POST /api/auth/register {name,email,password}        -> citizen token
2. POST /api/incidents (form-data: title, description, category, latitude, longitude, images)
3. GET  /api/incidents/nearby?lng=78.03&lat=30.31&radius=3000
4. POST /api/incidents/:id/confirm (2nd citizen; repeat -> 409)
5. PATCH /api/incidents/:id {"status":"verified"}       (authority)
6. POST /api/assignments {incidentId, teamId}           (authority)
7. PATCH /api/assignments/:id/accept -> POST /api/incidents/:id/updates -> PATCH /api/assignments/:id/complete (team)
8. GET /api/authority/dashboard, GET /api/notifications

## Email (optional)
Fill SMTP_* in .env (Gmail needs an app password). With SMTP_HOST empty, emails are printed in the server console.
Emails sent: welcome, password reset link (30 min), password changed, and every incident notification
(verified, rejected, assigned, work started, progress, resolved) with the address and a map link.

## Login and passwords
POST /api/auth/login needs { email, password, role } where role is citizen | authority | team.
The server checks the role matches the account. Public sign-up only creates citizens.
PATCH /api/auth/change-password, POST /api/auth/forgot-password, POST /api/auth/reset-password/:token

## Socket.IO
io(URL, { auth: { token } }) joins user:<id>, authority, team:<id> automatically.
Emit "incident:join" with an incident id to enter its room (server checks permission).
Events: incident:created, incident:updated, incident:confirmed, incident:progress,
        assignment:new, assignment:updated, notification:new

## Not included yet
Redis, BullMQ, automated tests.

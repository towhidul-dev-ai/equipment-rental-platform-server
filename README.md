# Rentora — Backend API

Rentora is an equipment-rental platform that connects customers who need equipment with owners who list equipment for rent. This repository contains the Express API, MongoDB data access, authentication integration, and payment processing endpoints used by the Rentora client.

## Live API

- **Backend API:** https://equipment-rental-platform-server-eight.vercel.app
- **Frontend:** https://equipment-rental-platform-client-eight.vercel.app

> These are the deployment URLs provided for the project. If the Vercel project uses a different production domain, update the links above and the CORS, trusted-origin, and OAuth configuration to match the canonical domain.

## Key Features

- REST API for equipment, rentals, favorites, profiles, and dashboard data.
- MongoDB persistence for users, equipment, rentals, favorites, payments, and profiles.
- Better Auth integration with MongoDB-backed authentication.
- JWT-based authorization for protected API routes.
- Role-based access control for Customer, Owner, and Admin users.
- Owner endpoints for managing equipment and retrieving rentals associated with the authenticated owner.
- Customer endpoints for creating and viewing rentals and managing favorites.
- Admin endpoints for managing users, equipment, and rental booking statuses.
- Stripe Checkout payment integration.
- Stripe webhook signature verification and payment-status updates.
- CORS configuration for local development and the deployed frontend.
- Request validation, error responses, and MongoDB ObjectId validation.

## Main Technologies

- Node.js
- Express 5
- MongoDB
- Better Auth
- Stripe

## Main npm Packages Used

The following packages are identified from the backend code and configuration shared during development. Check `package.json` for exact installed versions and the complete dependency list.

- `express` — HTTP server and REST API routing.
- `mongodb` — MongoDB driver and database access.
- `better-auth` — authentication and session management.
- `@better-auth/mongo-adapter` — MongoDB adapter for Better Auth, if present in the installed backend configuration.
- `cors` — Cross-Origin Resource Sharing middleware.
- `dotenv` — loading local environment variables.
- `stripe` — Stripe Checkout and webhook integration.

## Getting Started

### Prerequisites

- Node.js compatible with the version used by the project.
- npm.
- A MongoDB database and connection string.
- Stripe credentials for payment features.
- OAuth credentials for the social providers enabled in Better Auth.

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Create a `.env` file in the backend project root. The following names reflect the configuration discussed during development. Use the exact names referenced by your current source code and never commit real secret values.

```env
PORT=5000
DB_URL=mongodb+srv://<username>:<password>@<cluster>/<database>

BETTER_AUTH_URL=http://localhost:5000
BETTER_AUTH_SECRET=<strong-random-secret>
FRONTEND_URL=http://localhost:3000

GITHUB_CLIENT_ID=<github-client-id>
GITHUB_CLIENT_SECRET=<github-client-secret>
GOOGLE_CLIENT_ID=<google-client-id>
GOOGLE_CLIENT_SECRET=<google-client-secret>

STRIPE_SECRET_KEY=<stripe-secret-key>
STRIPE_WEBHOOK_SECRET=<stripe-webhook-signing-secret>
```

The database name used during development was `rental-platform`. Confirm whether your MongoDB connection selects the database in the connection string or in the application code.

For production, configure these values in the backend Vercel project's Environment Variables settings. Set `BETTER_AUTH_URL` to the deployed backend URL and `FRONTEND_URL` to the canonical deployed frontend URL. Use production OAuth and Stripe credentials as appropriate.

### 3. Start the development server

Use the script defined in `package.json`. The project has used these commands during development:

```bash
npm run dev
```

If your `dev` script is not configured, check `package.json`. The previously used direct command was:

```bash
node index.js
```

The local API is expected at [http://localhost:5000](http://localhost:5000).

### 4. Production start

```bash
npm start
```

Confirm that the `start` script in `package.json` points to the backend entry file.

## Authentication and Security Notes

- Protected routes use the authenticated user supplied by Better Auth/JWT middleware.
- Customer, Owner, and Admin permissions should be enforced on the server, not trusted from client-supplied role or customer identifiers.
- Keep Better Auth's `trustedOrigins` synchronized with the local and production frontend origins.
- Configure CORS to allow the exact frontend origins that should access the API.
- Register the Better Auth Express handler using the syntax appropriate for Express 5. The raw Stripe webhook route must receive the unparsed request body for signature verification.
- Stripe payment status must be updated only after a verified Stripe event. Admin booking-status updates should not manually mark payments as paid.
- Never commit `.env`, database credentials, OAuth client secrets, Stripe keys, or webhook secrets.

## API Areas

The backend includes routes for the following application areas (route prefixes should be confirmed against the current `index.js`):

- Authentication: `/api/auth/*`
- Customer rentals: `/api/customer/rentals`
- Favorites: `/api/favorites`
- Owner equipment and rentals: `/owner/equipment`, `/owner/rentals`
- Admin rentals: `/api/admin/rentals`
- Stripe webhook: `/api/stripe/webhook`

## Related Repository

The client repository contains the Next.js website, role-based dashboards, UI components, Better Auth client, and API service modules.

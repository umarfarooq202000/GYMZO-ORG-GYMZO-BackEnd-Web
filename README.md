# GYMZO Backend

API for the GYMZO web app. NestJS 12, PostgreSQL 17 and Prisma 7.

## Run locally

Needs Node.js 22.12+ or 24+, and Docker for the database.

```bash
npm install
cp .env.example .env    # then set OTP_SECRET: openssl rand -hex 32
npm run db:up           # start PostgreSQL
npm run db:deploy       # create the tables
npm run dev             # http://localhost:4000/api
```

Sign-in codes are printed in the server log. An SMS provider is not connected yet, so the API
refuses to start with `NODE_ENV=production`. To connect one, implement `OtpSender`
(`src/auth/otp-sender.ts`) and add it to `OTP_DELIVERY` in `src/config/env.ts`.

## Endpoints

| Method | Path                    | Access    | Purpose                                   |
| ------ | ----------------------- | --------- | ----------------------------------------- |
| GET    | `/api/health`           | Guest     | API and database status                   |
| POST   | `/api/auth/otp/request` | Guest     | Send a code: `{ phone }`                  |
| POST   | `/api/auth/otp/verify`  | Guest     | Sign in or sign up: `{ phone, code }`     |
| POST   | `/api/auth/logout`      | Guest     | End the session                           |
| GET    | `/api/users/me`         | Signed in | Profile, with the user's role at each gym |
| PATCH  | `/api/users/me`         | Signed in | Update `{ name, email }`                  |

- `phone` includes the country code, e.g. `+91…`.
- The session is an HTTP-only cookie. Frontend requests need `credentials: "include"`.
- A new user has `name: null`, so the frontend can ask for it after the first sign-in.
- Routes require sign-in unless marked `@Public()`.
- Member and owner are roles at a gym (`GymAccess`), so one person can hold both.

## Checks

```bash
npm run typecheck
npm run lint
npm test
npm run test:e2e        # needs the database running
```

After changing `prisma/schema.prisma`, run `npm run db:migrate`.

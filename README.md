# webdev-server

Express server for Kambaz and the Lab 5 exercises (CS5610, Chapter 5). The data lives in memory, so everything resets when the server restarts.

## Running locally

Requires Node 22 or later.

```sh
npm install
npm run dev      # nodemon + tsx, reloads on save, http://localhost:4000
npm start        # tsx, no reload (what Render runs)
```

Check it's up: `http://localhost:4000/` and `http://localhost:4000/api/courses`.

## Environment

Put these in `.env` at the project root. Git ignores this file, so it never gets committed.

| Variable | Local | Render |
|---|---|---|
| `SERVER_ENV` | `development` | `production` |
| `CLIENT_URL` | `http://localhost:3000` | the Vercel origin, no trailing slash |
| `SERVER_URL` | `http://localhost:4000` | the Render hostname, no `https://` |
| `SESSION_SECRET` | any phrase | a new phrase that's never committed |
| `DATABASE_CONNECTION_STRING` | `mongodb://127.0.0.1:27017/kambaz` | the Atlas `mongodb+srv://` URI, with `/kambaz` in the path |

`CLIENT_URL` is the only origin CORS allows, and it has to match the client exactly. When `SERVER_ENV` isn't `development`, session cookies are `SameSite=None; Secure` and the app trusts Render's proxy, so the Vercel site can send cookies to the server.

## API

In `GET /api/users/:userId/courses` and the enrollment routes, `:userId` can be `current` to mean the signed-in user (401 if nobody is signed in). Unknown ids on update and delete return 404.

| Area | Routes |
|---|---|
| Account | `POST /api/users/signup`, `/signin`, `/signout`; `GET /api/users/profile`; `PUT /api/users/:userId` |
| People | `GET /api/courses/:courseId/users`; `GET /api/users/:userId`; `POST /api/users`; `DELETE /api/users/:userId` (create, delete and editing other users need faculty or admin) |
| Courses | `GET /api/courses`; `GET /api/users/:userId/courses`; `POST /api/users/current/courses`; `PUT` and `DELETE /api/courses/:courseId` |
| Modules | `GET` and `POST /api/courses/:courseId/modules`; `PUT` and `DELETE /api/modules/:moduleId` |
| Assignments | `GET` and `POST /api/courses/:courseId/assignments`; `PUT` and `DELETE /api/assignments/:assignmentId` |
| Enrollments | `POST` and `DELETE /api/users/:userId/courses/:courseId` |
| Lab 5 | everything under `/lab5/*` |

Deleting a course also deletes its enrollments, modules and assignments.

## Deploying (Render + Vercel)

1. Push the `a5` branch to GitHub.
2. On Render, create a new Web Service from this repo and point it at the `a5` branch.
   - Build command: `npm install`
   - Start command: `npm start`
   - Instance type: Free
3. On Render, set the four environment variables using the values in the Render column above. If Render changes the hostname, update `SERVER_URL` to match and redeploy.
4. Check `https://<render-host>/`, `/api/courses` and `/api/courses/RS101/modules` in a browser.
5. On Vercel, set `NEXT_PUBLIC_HTTP_SERVER=https://<render-host>` (no trailing slash) for Production and Preview, since a branch deploy is a Preview deploy. Then redeploy.
6. On the live site, confirm in DevTools → Network that no requests go to `localhost:4000`.

The free Render instance goes to sleep when it's idle, so the first request after a while can take a little longer.

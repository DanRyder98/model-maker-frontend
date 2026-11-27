

https://github.com/user-attachments/assets/dcdb11a3-77a3-4017-bde2-fc64417b5a5a

# Model Maker

Model Maker trains a small neural network on a CSV file and lets you compare configurations. Upload a dataset, choose the input columns and a numeric target, then set the learning rate, epochs, hidden layers, and neurons per layer.

Training runs in a separate Python service. This app creates the job, shows progress as each epoch finishes, and keeps the result.

## What you can do

- Sign in with the app password. Google or Discord can be added as well
- Upload a CSV, or start from the included sample housing dataset
- Watch the current epoch and loss while the model trains
- Review test loss, R², the loss curve, and a few sample predictions
- Reopen or delete earlier runs

A quiet ambient loop starts after the first click, and the tone rises with training progress. A short chime plays when a run finishes.

## How the pieces fit

```
browser
  → Next.js app (this repo)
      → Postgres, for users and saved runs
      → Model Maker API, which trains the network
          → POST /api/update-model, with a shared secret, as each epoch completes
```

The training service is a separate project. Both sides must use the same `CALLBACK_SECRET`.

## Requirements

- Node.js 20
- Docker, for the local Postgres database
- The Model Maker API running and reachable at `ML_API_URL`

## Setup

```bash
cp .env.example .env
npm install
./start-database.sh
npm run db:migrate
npm run dev
```

Open `http://localhost:3000`.

`./start-database.sh` reads `DATABASE_URL` and starts a Postgres container named `model-maker-postgres`. Generate `AUTH_SECRET` with `npx auth secret`. Use a long random value for `CALLBACK_SECRET`, and copy it into the API project.

The app password signs you in on its own. Google and Discord are optional; leave unused provider values blank.

| Variable                                  | Purpose                                                        |
| ----------------------------------------- | -------------------------------------------------------------- |
| `AUTH_SECRET`                             | Session encryption secret                                      |
| `APP_PASSWORD`                            | Password requested before the sign-in button                   |
| `CALLBACK_SECRET`                         | Shared secret the training service sends with progress updates |
| `ML_API_URL`                              | Training service, for example `http://localhost:8001`          |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET`   | Google OAuth credentials                                       |
| `AUTH_DISCORD_ID` / `AUTH_DISCORD_SECRET` | Discord OAuth credentials                                      |
| `DATABASE_URL`                            | Postgres connection string                                     |

## Scripts

| Script               | Purpose                            |
| -------------------- | ---------------------------------- |
| `npm run dev`        | Start the Next.js dev server       |
| `npm run db:migrate` | Create and apply a local migration |
| `npm run db:deploy`  | Apply committed migrations         |
| `npm run check`      | Lint and typecheck                 |
| `npm run build`      | Production build                   |

## Sample data

`public/sample-housing.csv` is a small housing table with `sqft`, `bedrooms`, `bathrooms`, `age`, and `price`. The form also links to it. Choose `price` as the target and any of the other columns as inputs.

The network is a regression model: the target column has to be numeric, and it cannot also be selected as an input.

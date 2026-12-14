# FoodBridge front end

React 18 + Vite + React Router + lucide-react. Built from "FoodBridge Figma UI UX Plan.pdf"
(18 screens + success, empty states and 404). Design tokens in `src/styles.css`.

    npm install
    npm run dev      # http://localhost:5173

## Demo logins (data is kept in localStorage; Profile > "Reset demo data" restores it)
| Role     | Email                 | Password  |
|----------|-----------------------|-----------|
| Donor    | donor@foodbridge.pk   | donor123  |
| Receiver | ngo@foodbridge.pk     | ngo12345  |
| Admin    | admin@foodbridge.pk   | admin123  |

## Connecting the MERN back end
`src/store.jsx` is the only data layer. Its shapes match the plan's MongoDB collections
(users, donations, claims, notifications), so replace each function with an API call.

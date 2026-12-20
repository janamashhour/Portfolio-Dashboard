# The Little Library: Admin Dashboard

The admin dashboard for the portfolio. It uses the **same Supabase project** as the portfolio website ("Jana's Library").

## Run it

```
npm install
npm start        # opens http://localhost:3001
```

(The portfolio website runs on http://localhost:3000, the dashboard on 3001, so both can run together.)

## What is inside

| Part | Where |
|---|---|
| Supabase connection (URL + publishable key) | `src/lib/supabase.js` |
| Login state, session, admin check | `src/context/AuthContext.jsx` |
| Protected routes | `src/components/ProtectedRoute.jsx`, `src/App.js` |
| Sidebar + top bar | `src/components/Layout.jsx` |
| Overview with statistics | `src/pages/Overview.jsx` |
| Projects (list, add, edit, delete, picture upload) | `src/pages/Projects.jsx`, `src/pages/ProjectForm.jsx` |
| Categories, Technologies, Education, Experience, Skills, Achievements | `src/pages/simplePages.jsx` (all use `src/components/CrudPage.jsx`) |
| Messages inbox | `src/pages/Messages.jsx` |
| Profile + change password | `src/pages/Settings.jsx` |
| Colours and layout | `src/index.css` |

## Security

* Login is Supabase Auth (email + password). There is no public sign-up; admin accounts are created in the Supabase dashboard (Authentication > Users) and then added to the `admins` table.
* Row Level Security is on for every table. Visitors can only read published content (and send a contact message). Only users listed in `admins` can add, edit or delete.
* The secret `service_role` key is never used here. Only the publishable key is in the code.
* Do not write passwords in this repository.

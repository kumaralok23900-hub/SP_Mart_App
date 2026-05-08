# PayBack Pro

PayBack Pro is a mobile-first customer credit tracking and payment recovery web app for shopkeepers, freelancers, and small businesses in India.

## Features
- Firebase Phone Authentication (OTP + invisible reCAPTCHA)
- Dashboard with pending, received, customer, and overdue metrics
- Customer CRUD with search
- Transaction CRUD with paid/unpaid tracking
- WhatsApp reminder links with reminder counter
- UPI-ready data model through settings (UPI ID)
- Analytics with paid vs pending chart
- Settings/profile updates
- Firestore security rules and Firebase Hosting config

## Stack
- HTML5, CSS3, Vanilla JavaScript (frontend)
- Firebase Authentication + Cloud Firestore + Hosting (backend/services)

## Project Structure
- `public/index.html` - App shell + bottom navigation
- `public/css/styles.css` - Mobile-first fintech UI styling
- `public/js/main.js` - Router, auth flow, CRUD, reminders, analytics
- `public/js/firebase.js` - Firebase SDK initialization and exports
- `public/js/firebase-config.js` - Firebase project config placeholders
- `firestore/firestore.rules` - Access control rules
- `firebase.json` - Hosting and Firestore config

## Setup
1. Create a Firebase project.
2. Enable Phone Authentication in Firebase Console.
3. Create Firestore in production mode.
4. Replace placeholders in `public/js/firebase-config.js`.
5. Deploy rules and hosting:
   ```bash
   firebase deploy --only firestore:rules
   firebase deploy --only hosting
   ```

## Notes
- For production, add real PWA icons in `public/icons/` (`icon-192.png`, `icon-512.png`).
- Add Firebase App Check and stricter validation rules for enterprise-grade hardening.

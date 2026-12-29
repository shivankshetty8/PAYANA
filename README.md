# Payana (ಪಯಣ)

Prepaid auto-rickshaw and traffic police management for Shivamogga.
Code for the District 2026, Problem Statement 5.

This is a hackathon prototype with sample people, autos and challans. It is not an official police service.

## Run it

Needs Node.js 18 or newer. There is nothing to install.

```
node server.js
```

Open http://localhost:3000. Login codes show on screen in demo mode.

To show it on several phones at once, connect them to the same Wi-Fi and open `http://<laptop IP>:3000` on each. All screens update together. Take a phone hotspot as a backup, since college Wi-Fi often blocks devices from reaching each other.

**Camera:** browsers allow the live camera only on `localhost` or an `https` address. On a plain laptop address (`http://192.168...`) the page offers the phone's camera app and typing the number instead. Put the site on Render to show live scanning on phones.

The map, fonts and libraries are inside the project, so it also runs without internet.

## Put it online

1. Push this folder to GitHub.
2. On Render, choose New > Blueprint and pick the repository. `render.yaml` holds the settings.

On a free plan the server may sleep and lose saved data when it restarts. It then starts again with the sample data. Use a paid disk and set `DATA_DIR` to keep data.

| Setting | Meaning |
|---|---|
| `PORT` | Port, 3000 if not set |
| `DATA_DIR` | Folder for the encrypted data and backups |
| `DATA_KEY` | Secret used to encrypt the data. If not set, a key file is made in `DATA_DIR` |
| `DEMO=0` | Turns off on-screen codes, demo clock and reset. Configure `SMS_PROVIDER_URL` + `SMS_API_KEY` first |
| `GEMINI_API_KEY` | Optional Gemini key for `/api/ai-draft` night-permit letter drafting (falls back to local EN/KN/HI/UR templates when unset) |
| `SMS_PROVIDER_URL` | Optional SMS provider HTTP POST endpoint for OTP delivery |
| `SMS_API_KEY` | Optional Bearer API key for `SMS_PROVIDER_URL` |
| `MAPS_API_KEY` | Optional map API key (falls back to bundled offline Shivamogga Leaflet tiles) |

Copy `.env.example` to `.env` to set any of these locally. `server.js` loads `.env` automatically with zero external packages.

## Sample logins

Only the people the demo needs are included. Anyone can also sign up with a mobile number.

| Person | Login | What to show |
|---|---|---|
| Ananya, passenger | 5550020001 | Booking, wrong auto, overcharge |
| Manjunath, driver | 5550010001 | Own auto, permanent UID |
| Ravi, driver | 5550010002 | Rents, so a TUID. Old unpaid challan blocks his night permit |
| Imran, driver | 5550010003 | Fitness certificate has expired |
| Lakshmi, driver | 5550010004 | Night permit waiting for a decision |
| Prakash, driver | 5550010005 | Night permit has expired, repeat fare complaint |
| Traffic officer | SMG-TP-101 | Police desk |
| Administrator | SMG-TA-001 | Fares, officers, rules, activity log |

## Demo in six steps

Press **Demo guide** at the bottom of any page, or in Settings.

1. Passenger books from the railway station. Press "Demo: wrong auto". The dispute reaches the police at once.
2. Driver charges more. Enter the amount taken. The extra is worked out and sent.
3. Ravi asks for a night permit. An unpaid challan older than 30 days stops him.
4. An officer reads Lakshmi's signed letter, approves it and opens the PDF.
5. 11:30 pm inspection. Prakash's permit has expired. Record it and issue a challan.
6. The administrator sees repeat cases, stand demand and the activity log.

To use a teammate as the driver on another phone, turn off "Play the driver for me" in Demo guide on the passenger phone.

## How spots stay up to date

- A driver chooses his stand and goes on duty. Passengers and police see the new count at once.
- A mark not confirmed for 45 minutes drops off the map.
- Sample drivers have nobody behind them, so in demo mode their marks renew by themselves.

## Where each required screen is

| Brief | Here |
|---|---|
| Login | First page: Sign up, Log in, Check an auto |
| Main Dashboard | Police > Overview |
| Local events and what answers them | Shivamogga, in every account's menu |
| Driver Registration, Vehicle Registration | Log in as an auto driver with a new number. Police > Drivers and autos |
| Document Verification | Police > Drivers and autos > Documents, and each driver's record |
| Prepaid Auto Management | Police > Stands and fares > Prepaid counter |
| Fare Calculator | Passenger > Check. Police > Stands and fares > Fares |
| Auto Stand Management | Police > Stands and fares |
| Night-Duty Permit Application | Auto driver > Night |
| Permit Approval | Police > Night permits |
| QR Code Management | Police > Stands and fares > QR codes |
| Public Verification | First page > Check an auto: live camera or number, no account needed |
| Traffic Police Inspection | Police > Inspect an auto |
| Violation Management | Police > Challans > Violations |
| Public Grievance Portal | Passenger > Complaints, or first page > Check an auto > Report an auto |
| Incident Management | Police > Complaints > Incidents |
| Reports & Analytics | Police > Reports, with CSV |
| Administration | Police > Reports and rules > Administration, as SMG-TA-001 |
| Language, text size, layout, light or dark, voice | Settings |

## How the security points are met

| Brief asks | Built |
|---|---|
| Role-based access | Every action is checked again on the server. Each role is sent only what it may see |
| QR without personal data | The QR holds a random reference such as `U-EWRT3J4` |
| Only officers see full records | The public check shows name, photo, plate, SMG number, status and rating. No phone or document number |
| Permit states clearly different | Active, expired, suspended, cancelled and rejected each have their own result |
| Only administrators change fares | Officers get "not allowed" |
| Audit trail | Each entry carries the check value of the one before it, so a later edit shows |
| Encryption and backups | AES-256-GCM file, hourly backups, the last 48 kept |
| Retention | Passenger details are removed from old rides after the set number of days, 180 to start |
| Officers verify automated findings | Complaint sorting and rule checks only suggest. An officer decides |
| Consent | Asked at sign-up with an unticked box, kept with date and terms version, asked again if the terms change |
| Delete my data | Settings > Your data. A driver with an unpaid challan or an open case cannot delete until it is settled. Complaint text stays with the police without the passenger's name. Hourly backups still hold the data until they are replaced, up to 48 hours |

Traffic between phones and the server is encrypted only when the site is served over https, as it is on Render. It is not on a plain laptop address.

## Languages and read aloud

English, Kannada, Hindi and Urdu. Urdu runs right to left. English and Kannada are written side by side in the code. Hindi and Urdu are in `public/lang.js`, looked up by the English line. A native reader should check the wording before real use.

Read aloud uses the voices on the device. Chrome on Android and Microsoft Edge carry the most Indian voices. If a device has no Urdu voice, a Hindi voice reads the same words. Voice and speed are in Settings.

## AI training, only with consent

The box is off until the person ticks it, and can be turned off any time in Settings > Your data. Two small parts learn, inside this app, with no outside AI service:

- **Complaint sorter.** A word-count (naive Bayes) model. It learns from complaints that an officer has closed and whose writer said yes. It only suggests a type when the fixed word rules find none.
- **Busy spots.** Counts rides of people who said yes, by stand and hour, and shows drivers where rides usually start.

Names, plates and digits are removed first. Both are worked out fresh each time, so a withdrawn yes removes what was learned.

## Terms and privacy

The Terms of use and the privacy page follow the Digital Personal Data Protection Act, 2023 and the DPDP Rules, 2025. They are a draft for a prototype. A lawyer and the department must check them before real use.

## Simulated, and what the real thing needs

| Part | In this prototype | Needed for real use |
|---|---|---|
| Aadhaar check | A demo code. Only the last 4 digits are asked | An authorised route such as DigiLocker or a licensed e-sign provider |
| Mobile OTP | Shown on screen | An SMS provider |
| DL, RC, FC, insurance check | An officer compares and approves | Transport department data access |
| Challans | Entered here or imported as a list | An official e-Challan link |
| Crime record check | The officer enters the police verification certificate number. No public crime data is used | The department's own verification process |
| Payment | Marked as paid | A payment provider |
| Auto movement | Moves by itself in the demo | Location from the driver's phone, with consent |
| WhatsApp | Opens a ready message | The desk's number, set in Administration |

## Values to confirm with the traffic police

- Minimum fare of ₹40 and ₹20 per km are from news reports. Reports differ on whether the minimum covers 1.5 km or 2 km.
- Night hours are 10 pm to 5 am. The drivers' association said in August 2026 that the night rate would run to 5:30 am.
- The 30-day challan limit is this project's rule. The central rule gives 45 days to pay or contest. Contested challans are not counted.
- The home pickup charge, ₹10 per km from the stand, from ₹10 up to ₹40, is a proposal.
- Station areas, stand capacities and challan amounts are sample values.

Fares, night hours, the challan limit, the home pickup charge and stand capacities can be changed on screen. Station areas are in `public/geo.js` and challan amounts in `public/core.js`.

## Code

| File | What it does |
|---|---|
| `public/core.js` | All rules: fares, routes, IDs, spot marks, documents, permits, challans, cases, roles, audit log. Shared by the browser and the server |
| `server.js` | Server, logins, encrypted storage, backups, live updates |
| `public/seed.js` | Sample data |
| `public/geo.js` | Pickup spots, places and map names in English and Kannada |
| `public/lang.js` | Hindi and Urdu for every line |
| `public/net.js` | Street network used for distance and the route line |
| `public/map/` | Map pictures for each zoom level |
| `public/public.js`, `settings.js`, `rider.js`, `police.js`, `app.js` | Screens |
| `tests/core.test.js` | 38 checks on the rules. Run `node --test` |

The map and street network were redrawn from OpenStreetMap, © OpenStreetMap contributors (ODbL). Small lanes may be missing or slightly off. Leaflet, qrcode-generator, jsQR and jsPDF are open-source libraries. Fonts are Inter and Noto Sans Kannada, Devanagari and Arabic (OFL).

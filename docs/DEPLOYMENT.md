# Step-by-Step Setup Guide: WhatsApp Business Cloud API → Firebase → Vercel

Follow these steps **in order** to connect your live WhatsApp Business number and Firebase backend.

---

## PART 1: Set Up Official Meta WhatsApp Business Cloud API

> Do NOT use unofficial WhatsApp Web libraries or scrapers. Always use Meta's official Cloud API.

### Step 1. Create a Meta Developer App
1. Go to https://developers.facebook.com/ and sign in with your Meta/Facebook account.
2. Click **My Apps → Create App**.
3. Choose **Other → Business** as the app type.
4. Enter an app name (e.g., your platform name) and link (or create) a **Meta Business Portfolio**.
5. Inside the app dashboard, find **WhatsApp** and click **Set up**.

### Step 2. Grab Your Temporary Test Credentials (for initial testing)
Go to **WhatsApp → API Setup**:
- Copy **Phone number ID** → `WHATSAPP_PHONE_NUMBER_ID`
- Copy **WhatsApp Business Account ID** → `WHATSAPP_BUSINESS_ACCOUNT_ID`
- Add your personal WhatsApp number under **To → Manage phone number list** (verify via OTP) to test before adding a production number.

### Step 3. Create a Permanent System User Access Token
Temporary tokens expire in 24 hours. For production:
1. Open **Business Settings** (https://business.facebook.com/settings).
2. Go to **Users → System Users → Add** (role: **Admin**).
3. Click **Add Assets → Apps** → select your app → grant **Full control**.
4. Click **Generate New Token**:
   - Select your app
   - Token expiration: **Never**
   - Permissions: `whatsapp_business_messaging` and `whatsapp_business_management`
5. Copy the generated token → `WHATSAPP_ACCESS_TOKEN` (keep this strictly server-side!).

### Step 4. Copy Your App Secret & Create a Verify Token
1. In Meta Developers → **App Settings → Basic**:
   - Copy **App ID** → `META_APP_ID`
   - Click **Show** next to **App Secret** → `META_APP_SECRET`
2. Invent a strong random string (e.g., run `openssl rand -hex 24`) → `META_VERIFY_TOKEN`.

### Step 5. Register Your Production WhatsApp Number (for real clinics)
1. In **WhatsApp → API Setup → Step 5: Add a phone number**, register a dedicated phone number not currently tied to the personal WhatsApp app.
2. Verify it via SMS/voice call.
3. Put the number in E.164 format (digits only, no `+`) into `NEXT_PUBLIC_WHATSAPP_BUSINESS_NUMBER` (e.g. `9198XXXXXXXX`).
4. This number automatically powers every clinic's QR code URL: `https://wa.me/9198XXXXXXXX?text=Hello%20<BRAND>%20<CLINIC_CODE>`.

### Step 6. Configure the Webhook (after deploying to Vercel / HTTPS)
1. In Meta Developers → **WhatsApp → Configuration → Webhook → Edit**:
   - **Callback URL:** `https://<your-domain>/api/whatsapp/webhook`
   - **Verify Token:** the exact value of `META_VERIFY_TOKEN`
2. Click **Verify and save** (Meta calls `GET /api/whatsapp/webhook`).
3. Click **Manage** under Webhook fields and subscribe to **`messages`**.

### Step 7. Submit Message Templates for Approval
Go to **WhatsApp Manager → Message Templates** and create these 4 **Utility** templates (English):
1. `appointment_confirmation`
2. `followup_reminder`
3. `appointment_cancellation`
4. `clinic_association_confirm`

(Exact draft body previews are listed in `src/lib/constants.ts` under `WHATSAPP_TEMPLATES`.)

---

## PART 2: Set Up Firebase (Phone Auth OTP + Firestore + Storage)

### Step 1. Create a Firebase Project
1. Go to https://console.firebase.google.com/ and click **Add project**.
2. Name it (e.g., `care-platform-prod`). Disable Google Analytics if not needed yet.
3. Click **Create project**.

### Step 2. Enable Billing Plan (Required for Live SMS OTP in India)
- Firebase **Blaze (pay-as-you-go)** plan is required for live Phone Auth SMS beyond test numbers (Google includes a generous monthly free tier for Auth/Firestore).
- During testing, you can stay on the free Spark plan using **Phone numbers for testing** (Step 3 below).

### Step 3. Enable Mobile Number (Phone) Authentication
1. In Firebase Console → **Build → Authentication → Get started**.
2. Open the **Sign-in method** tab → click **Phone** → toggle **Enable** → **Save**.
3. Expand **Phone numbers for testing (optional)** while testing locally:
   - Add `+919999900001` with test code `123456` (Super Admin)
   - Add `+919839001101` with test code `123456` (Clinic Owner)
4. Go to **Authentication → Settings → Authorized domains** and add:
   - `localhost` (usually included)
   - your production domain (e.g., `your-app.vercel.app` and your custom domain).

### Step 4. Create Cloud Firestore Database
1. Go to **Build → Firestore Database → Create database**.
2. Choose region **`asia-south1` (Mumbai)** — lowest latency for Kanpur & Varanasi clinics.
3. Start in **production mode**.
4. Deploy the security rules & indexes included in this repo:
   - Paste [firestore.rules](../firestore.rules) into **Firestore → Rules → Publish**, OR run `npx firebase-tools deploy --only firestore`.
   - Deploy indexes from [firestore.indexes.json](../firestore.indexes.json).

### Step 5. Enable Firebase Storage (Private Reports & Prescriptions)
1. Go to **Build → Storage → Get started** (use `asia-south1` if prompted).
2. Paste [storage.rules](../storage.rules) into **Storage → Rules → Publish** (ensures prescriptions & diagnostic reports are never publicly accessible).

### Step 6. Register a Web App (Client SDK Env Vars)
1. Click the gear icon → **Project settings → General → Your apps → Web (`</>`)**.
2. Register the app and copy the config values into `.env.local` and Vercel:
   - `NEXT_PUBLIC_FIREBASE_API_KEY`
   - `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
   - `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
   - `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
   - `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
   - `NEXT_PUBLIC_FIREBASE_APP_ID`

### Step 7. Generate a Service Account Key (Server Admin SDK Env Vars)
1. Click **Project settings → Service accounts → Generate new private key**.
2. Download the JSON file (NEVER commit it to Git!).
3. Copy three values into `.env.local` and Vercel:
   - `FIREBASE_PROJECT_ID` = `project_id`
   - `FIREBASE_CLIENT_EMAIL` = `client_email`
   - `FIREBASE_PRIVATE_KEY` = `private_key` (keep the `\n` escapes intact inside quotes!)

### Step 8. Create Your First Super Admin Document in Firestore
In **Firestore Database → Start collection → `users`**:
- Add a document for your own mobile number (example):
  ```json
  {
    "phone": "919999900001",
    "full_name": "Platform Owner",
    "role": "super_admin",
    "clinic_id": null,
    "is_active": true,
    "is_demo": false
  }
  ```
- When you sign in at `/login` using `+91 99999 00001`, the server verifies your Firebase Phone Auth token, attaches `role: "super_admin"` as a Firebase custom claim, and routes you directly to `/admin`.

---

## PART 3: Switch From Demo Mode to Production on Vercel
1. Set all variables from `.env.example` in **Vercel → Project Settings → Environment Variables**.
2. Set:
   - `APP_MODE=production`
   - `WHATSAPP_MODE=production`
   - `SESSION_SECRET=<random 32+ byte hex>`
   - `CRON_SECRET=<random 32+ byte hex>`
3. Redeploy on Vercel.
4. Go back to **Part 1, Step 6** to verify the Meta Webhook URL against your live Vercel URL.
5. Configure a Vercel Cron Job calling `POST /api/followups/process-reminders` every 15 minutes with header `Authorization: Bearer <CRON_SECRET>`.

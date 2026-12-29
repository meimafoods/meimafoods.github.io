# Meima Foods app on Firebase: setup (about 15 minutes, once)

## 1. Create the Firebase project
1. Go to https://console.firebase.google.com and click **Create a project**. Name it `meima-foods`. Turn Google Analytics off.
2. Stay on the free **Spark** plan. No card is needed.

## 2. Turn on login
1. Build > **Authentication** > Get started > **Email/Password** > Enable > Save.
2. Authentication > Settings > **Authorized domains** > Add domain: `meimafoods.github.io`

## 3. Create the database
1. Build > **Firestore Database** > Create database.
2. Location: **asia-south1 (Mumbai)**. Start in **production mode**.
3. Open the **Rules** tab, delete everything, paste the whole of `firestore.rules`, click **Publish**.

## 4. Connect the app
1. Project settings (gear icon) > Your apps > **Web** (`</>`) > register the app, name it `meima`. Skip hosting.
2. Copy the `firebaseConfig` values into `js/firebase-config.js`, replacing every `PASTE_...`.

## 5. Put it online
1. Create a new GitHub repository (for example `meima`) under your `meimafoods` account. Upload everything in this folder: `index.html`, `css`, `js`, `assets`.
2. Settings > Pages > deploy from branch `main`, folder `/ (root)`.
3. The app will be at `https://meimafoods.github.io/meima/`

## 6. Create the first administrator
Open `https://meimafoods.github.io/meima/#/setup` and fill in your name, email and a password. **Do this straight away**, before sharing the link with anyone: the first person to finish this screen becomes the administrator, and it only works once.

After that, open **Team** to add your wife, sister and others. Roles:
- **Admin**: everything, including Settings and Team.
- **Staff**: day-to-day entries. Can add materials and vendors.
- **Viewer**: read-only; sees materials, products, BOMs and stock, but no money or customers.

## 7. Quick check that the security rules work (2 minutes)
1. Create a Staff login in **Team**, sign in with it in a private window.
2. Open Masters > Customers: there should be no Add button.
3. Open `#/settings`: you should be sent back to the dashboard.
4. In the Firebase console, Firestore > Rules > **Rules Playground**: simulate an unauthenticated read of `/materials/x`. It must be denied.

## Free plan limits
Firestore free tier is 50,000 reads and 20,000 writes per day. This app reads each list once per visit and then updates live, so a shop of this size stays far below that.

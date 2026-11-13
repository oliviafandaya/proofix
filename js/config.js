// PROOFIX configuration. Edit this file to connect real services.
export const CONFIG = {
  // Public keys of brands allowed to issue signed PROOFIX QR codes (PFX1.*).
  // Only the PUBLIC key goes here; the private key stays with the brand.
  trustedKeys: [
    {"kty":"EC","x":"vBQae_AEI-gQJzOiChhrKhY6GtdioC4IewdTniy544k","y":"PiVEwMxA3Z9LX7jSOtkqonaBG1SOcqwv44SbMNHLi8I","crv":"P-256","kid":"proofix-demo-2026"}
  ],

  // Where the registry of genuine products lives. Can be a URL to your own API/JSON.
  registryUrl: "data/registry.json",

  // Public product database used for barcodes that are not in the registry.
  openBeautyFacts: "https://world.openbeautyfacts.org/api/v2/product/",

  // Community signals (need Firebase). A signed code belongs to one pack, so many different
  // accounts scanning the same serial means it was probably copied onto fake packs.
  community: {
    cloneWarn: 4,         // distinct accounts → "Possible copied code"
    cloneCounterfeit: 10, // distinct accounts → "Counterfeit (copied code)"
    reportsWarn: 3,       // user reports that turn "Not verified" into "Reported by others"
  },

  // Firebase web config: enables cloud accounts, Google sign-in and password reset emails.
  // Set to null to fall back to on-device accounts. These values are public by design.
  firebase: {
    apiKey: "AIzaSyCH4ZPHR7FEYwHLAWrjx3h0DZABVwd1-NE",
    authDomain: "proofix-9d4d1.firebaseapp.com",
    projectId: "proofix-9d4d1",
    storageBucket: "proofix-9d4d1.firebasestorage.app",
    messagingSenderId: "138737428734",
    appId: "1:138737428734:web:5660ca444d0dad20545daf",
  },
};

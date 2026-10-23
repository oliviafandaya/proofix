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

  // Where "Report suspicious product" emails go.
  reportEmail: "reports@proofix.app",

  // Optional: paste a Firebase web config here to enable cloud accounts,
  // Google sign-in and password reset emails. Leave null for on-device accounts.
  firebase: null,
  // firebase: { apiKey: "...", authDomain: "...", projectId: "...", appId: "..." },
};

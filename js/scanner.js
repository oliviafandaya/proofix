// Camera + photo barcode/QR reading, built on html5-qrcode (loaded in index.html as a global).
// Uses the native BarcodeDetector where the browser has one (Chrome/Android), ZXing otherwise (iOS, Firefox).

const formats = () => {
  const F = window.Html5QrcodeSupportedFormats;
  return [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.QR_CODE, F.DATA_MATRIX, F.CODE_128];
};
const make = (id) => new window.Html5Qrcode(id, {
  formatsToSupport: formats(), verbose: false,
  experimentalFeatures: { useBarCodeDetectorIfSupported: true },
});

export function cameraProblem(err) {
  const name = err?.name || String(err);
  if (!window.isSecureContext) return "The camera only works on a secure (https://) address. Open PROOFIX from its https link.";
  if (!navigator.mediaDevices?.getUserMedia) return "This browser can't use the camera. Try Chrome or Safari, or upload a photo instead.";
  if (/NotAllowed|Permission/i.test(name)) return "Camera permission was blocked. Allow camera access for this site in your browser settings, then try again.";
  if (/NotFound|Overconstrained|DevicesNotFound/i.test(name)) return "No camera was found on this device. Upload a photo of the barcode instead.";
  if (/NotReadable|TrackStart/i.test(name)) return "The camera is being used by another app. Close it and try again.";
  return "Couldn't start the camera. Upload a photo of the barcode or type the code instead.";
}

export class Scanner {
  constructor(elementId) { this.id = elementId; this.qr = null; this.done = false; }

  async start(onCode) {
    this.qr = make(this.id);
    this.done = false;
    const config = {
      fps: 12,
      // read a wide strip in the middle, which suits 1-D barcodes and still catches QR codes
      qrbox: (w, h) => ({ width: Math.floor(w * 0.82), height: Math.floor(Math.max(h * 0.32, 120)) }),
      aspectRatio: 0.75,
      disableFlip: false,
    };
    await this.qr.start({ facingMode: "environment" }, config, (text) => {
      if (this.done) return;
      this.done = true;
      navigator.vibrate?.(60);
      onCode(text);
    }, () => { /* no code in this frame */ });
  }

  async torch(on) {
    try {
      await this.qr.applyVideoConstraints({ advanced: [{ torch: on }] });
      return true;
    } catch { return false; }
  }
  torchSupported() {
    try { return !!this.qr?.getRunningTrackCapabilities?.().torch; } catch { return false; }
  }

  async stop() {
    if (!this.qr) return;
    try { if (this.qr.isScanning) await this.qr.stop(); this.qr.clear(); } catch { /* already stopped */ }
    this.qr = null;
  }
}

// Decode a barcode from an uploaded photo.
export async function scanImageFile(file, hiddenElementId) {
  const qr = make(hiddenElementId);
  try { return await qr.scanFile(file, false); }
  finally { try { qr.clear(); } catch { /* noop */ } }
}

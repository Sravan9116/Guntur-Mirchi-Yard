# Weighing Machine (Scale) Integration & Mock Guide

## 1. Existing Scale Integration Preserved
The existing farmer-to-buyer weighing workflow spans three frontend pages and backend pricing helpers:

1. **Farmer Verification (`public/Farmer.html` + `public/scripts/Farm script.js`)**
   - Farmer enters Farmer ID (`userid`), Name, Phone Number, and Crop Type (`Teja`, `Guntur Sannam`, `Byadgi`, etc.).
   - Calls `POST /api/users/check-user` with `{ userid, phone }`.
   - Saves `currentFarmerID` and `mirchiType_<userid>` in `localStorage` and navigates to `link fam to buy.html`.
2. **Buyer / Shop Linking (`public/link fam to buy.html`)**
   - Lists Mirchi Yard shops (`shopNo`, `name`, `member`, `phone`).
   - Saves `selectedShop` to `localStorage` and navigates to `read weight.html`.
3. **Weight & Price Display (`public/read weight.html`) and Hardware Scale Reader (`public/Weight farmer.html`)**
   - `public/Weight farmer.html` implements **Web Serial API** directly in the browser:
     - Calls `navigator.serial.requestPort()`
     - Opens serial port at `baudRate: 9600`
     - Reads UTF-8 chunks via `port.readable.getReader()` + `TextDecoder`
     - Parses numeric weight (`!isNaN(weight)`) and computes `totalPrice = weight * rate`
   - Preserved rates per kg:
     - `Teja`: ₹200/kg
     - `Guntur Sannam`: ₹250/kg
     - `Byadgi`: ₹180/kg

---

## 2. Local Safe Mock Mode (When Hardware Is Unavailable)
Because no physical weighing scale is connected during local development/testing:
- **Frontend (`public/Weight farmer.html`)**:
  - Clearly reports Web Serial availability (`navigator.serial` supported vs unavailable).
  - Never claims a real hardware connection when no scale is connected.
  - Provides a **Mock / Simulated Scale Reading** panel allowing manual sample weight entry or a simulated reading from `GET /api/scale/mock`, syncing `currentWeight` and `currentTotalPrice` to `localStorage` for `read weight.html`.
- **Backend (`src/services/ScaleService.js` + `src/route/mirchiRoutes.js`)**:
  - `POST /api/scale/calculate`: calculates `totalPrice` from `weightKg` and `mirchiType`.
  - `GET /api/scale/mock?weight=25.5&mirchiType=Teja`: returns a clearly flagged simulated reading (`isMock: true`).
  - `GET /api/scale/hardware-info`: returns the exact hardware specifications required to finalize real-device parsing.

---

## 3. Hardware Details Needed to Complete Real Scale Integration
Do **not** assume a scale protocol without inspecting the actual device manual or serial capture from the Mirchi Yard scale. Before finalizing hardware parsing in `public/Weight farmer.html`, obtain:

1. **Physical Connection & Driver**:
   - USB-to-RS232 serial adapter chipset (e.g., CH340, FTDI, PL2303), direct USB CDC/virtual COM port, or Bluetooth SPP.
   - Windows Device Manager COM port assignment and driver availability.
2. **Serial Port Parameters**:
   - Baud rate (existing code assumes `9600` — confirm if `2400`, `4800`, `9600`, or `19200`).
   - Data bits (`7` or `8`), parity (`none`, `even`, `odd`), stop bits (`1` or `2`), flow control (`none`, `hardware`).
3. **Data Frame / Wire Protocol**:
   - Mode: continuous broadcast stream vs poll/command-response (e.g. sending `W\r\n` or `R` to request weight) vs print-button trigger.
   - Framing delimiter: `\r\n`, `\n`, `STX`/`ETX` (`0x02`/`0x03`), or fixed byte packet length.
   - Payload format: raw numeric text vs prefixed status strings (e.g., `ST,GS,+0025.50 kg` or binary BCD), unit (`kg` vs `g`), sign/tare flag, and stability bit so only settled weights are recorded.
4. **Browser Constraints**:
   - Web Serial (`navigator.serial`) only works in Chromium-based browsers (Chrome/Edge) over `https://` or `http://localhost` (not `file://` and not Firefox/Safari).

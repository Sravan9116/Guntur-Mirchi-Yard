const MIRCHI_RATES = {
  teja: 200,
  's17/teja': 200,
  'guntur sannam': 250,
  '334/s4/guntur sannam': 250,
  byadgi: 180,
  '355/byadgi': 180,
};

const DEFAULT_BOARD_PRICES = {
  'item-1': '200/-',
  'item-2': '250/-',
  'item-3': '180/-',
  'item-4': '190/-',
  'item-5': '160/-',
  currentRatePerKg: 100,
  latestPrice: 0,
};

const boardPrices = { ...DEFAULT_BOARD_PRICES };

function normalizeMirchiType(mirchiType) {
  return String(mirchiType || '').trim().toLowerCase();
}

function getRateForVariety(mirchiType) {
  const key = normalizeMirchiType(mirchiType);
  if (key in MIRCHI_RATES) {
    return MIRCHI_RATES[key];
  }
  if (key.includes('teja')) return MIRCHI_RATES.teja;
  if (key.includes('sannam')) return MIRCHI_RATES['guntur sannam'];
  if (key.includes('byadgi')) return MIRCHI_RATES.byadgi;
  return null;
}

function calculateWeightPrice({ weightKg, mirchiType, customRatePerKg }) {
  const parsedWeight = Number(weightKg);
  if (!Number.isFinite(parsedWeight) || parsedWeight <= 0) {
    const err = new Error('Weight must be a positive number in kilograms.');
    err.statusCode = 400;
    throw err;
  }

  let ratePerKg =
    customRatePerKg !== undefined && customRatePerKg !== null
      ? Number(customRatePerKg)
      : getRateForVariety(mirchiType);

  if (!Number.isFinite(ratePerKg) || ratePerKg <= 0) {
    ratePerKg = boardPrices.currentRatePerKg;
  }

  const totalPrice = Number((parsedWeight * ratePerKg).toFixed(2));
  boardPrices.latestPrice = totalPrice;

  return {
    weightKg: Number(parsedWeight.toFixed(3)),
    unit: 'kg',
    mirchiType: mirchiType || 'Standard',
    ratePerKg,
    totalPrice,
  };
}

function getMockScaleReading({ weightKg = 25.5, mirchiType = 'Teja' } = {}) {
  const calculation = calculateWeightPrice({ weightKg, mirchiType });
  return {
    ...calculation,
    isMock: true,
    productionReady: false,
    source: 'mock-weighing-machine',
    mockWarning: 'Simulated scale output only — physical serial weighing machine is not connected.',
    note: 'Simulated scale output (no physical weighing hardware connected).',
    timestamp: new Date().toISOString(),
  };
}

function getPricesSnapshot() {
  return {
    ...boardPrices,
    varieties: MIRCHI_RATES,
    price: boardPrices.latestPrice,
  };
}

function updateBoardPrice(itemId, priceValue) {
  const num = Number(priceValue);
  if (!Number.isFinite(num) || num <= 0) {
    const err = new Error('Price must be a positive number.');
    err.statusCode = 400;
    throw err;
  }
  const key = String(itemId).startsWith('item-') ? String(itemId) : `item-${itemId}`;
  boardPrices[key] = `${num}/-`;
  return getPricesSnapshot();
}

function getHardwareRequirements() {
  return {
    existingBrowserIntegration: 'Web Serial API (navigator.serial.requestPort, baudRate: 9600)',
    protocolAssumed: false,
    requiredHardwareDetails: [
      'Connection interface (USB-to-RS232 serial adapter, native COM/USB CDC, or Bluetooth SPP)',
      'Serial parameters (baud rate, data bits, parity, stop bits, flow control)',
      'Payload framing and line delimiter (e.g. CR/LF, STX/ETX, or continuous stream interval)',
      'Payload encoding (ASCII text vs binary packets) and exact parsing format (e.g. sign, decimal position, unit kg/g, stable vs unstable flag)',
      'Operating system COM port / driver details on the target Windows laptop',
    ],
  };
}

module.exports = {
  MIRCHI_RATES,
  getRateForVariety,
  calculateWeightPrice,
  getMockScaleReading,
  getPricesSnapshot,
  updateBoardPrice,
  getHardwareRequirements,
};

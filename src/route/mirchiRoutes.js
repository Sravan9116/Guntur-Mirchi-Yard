const express = require('express');
const router = express.Router();
const { getSupabaseReadiness } = require('../config/supabase');
const scaleService = require('../services/ScaleService');

router.get('/health', (req, res) => {
  const supabase = getSupabaseReadiness();
  res.setHeader('X-DB-Mode', supabase.mode);
  res.json({
    status: 'ok',
    dbMode: supabase.mode,
    isMock: supabase.isMock,
    productionReady: supabase.productionReady,
    mockWarning: supabase.mockWarning,
    timestamp: new Date().toISOString(),
  });
});

router.get('/supabase/status', (req, res) => {
  res.json(getSupabaseReadiness());
});

router.get('/price', (req, res) => {
  res.json(scaleService.getPricesSnapshot());
});

router.get('/prices', (req, res) => {
  res.json(scaleService.getPricesSnapshot());
});

router.post('/prices', (req, res) => {
  try {
    const { itemId, price } = req.body || {};
    if (!itemId || price === undefined) {
      return res.status(400).json({ success: false, message: 'itemId and price are required.' });
    }
    const snapshot = scaleService.updateBoardPrice(itemId, price);
    return res.json({
      success: true,
      isMock: true,
      persistent: false,
      mockWarning: 'Board prices updated in local in-memory state only (not persisted to Supabase).',
      data: snapshot,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
});

router.post('/scale/calculate', (req, res) => {
  try {
    const result = scaleService.calculateWeightPrice(req.body || {});
    return res.json({ success: true, data: result });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
});

router.get('/scale/mock', (req, res) => {
  try {
    const weightKg = req.query.weight !== undefined ? Number(req.query.weight) : 25.5;
    const mirchiType = req.query.mirchiType || 'Teja';
    const reading = scaleService.getMockScaleReading({ weightKg, mirchiType });
    res.setHeader('X-Mock-Scale', 'true');
    return res.json({
      success: true,
      isMock: true,
      productionReady: false,
      data: reading,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
});

router.get('/scale/hardware-info', (req, res) => {
  res.json(scaleService.getHardwareRequirements());
});

module.exports = router;

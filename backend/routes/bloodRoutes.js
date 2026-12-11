
const express = require("express");
const router = express.Router();

const bloodController = require("../controllers/bloodController");

// Add blood stock
router.post("/add", bloodController.addBloodStock);

// Get blood stock
router.get("/", bloodController.getBloodStock);

module.exports = router;


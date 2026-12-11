const express = require("express");
const router = express.Router();

const donorController = require("../controllers/donorController");

router.post("/register", donorController.registerDonor);
router.get("/", donorController.getDonors);

module.exports = router;

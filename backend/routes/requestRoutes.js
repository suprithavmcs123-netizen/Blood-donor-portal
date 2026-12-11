const express = require("express");
const router = express.Router();
const { createBloodRequest, getBloodRequests, updateRequestStatus } = require("../controllers/requestController");

router.post("/", createBloodRequest);
router.get("/", getBloodRequests);
router.put("/:id/status", updateRequestStatus);

module.exports = router;
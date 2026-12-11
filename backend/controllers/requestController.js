const db = require("../config/db");

const createBloodRequest = async (req, res) => {
    const {
        patientName,
        contactNumber,
        bloodGroup,
        component = "Whole Blood",
        unitsRequired,
        hospitalName,
        city,
        requiredDate,
        priority = "Urgent"
    } = req.body;

    if (!patientName || !contactNumber || !bloodGroup || !unitsRequired || !hospitalName || !city || !requiredDate) {
        return res.status(400).json({ success: false, message: "Please fill all required emergency request fields." });
    }

    const requestCode = "REQ-" + Math.floor(100000 + Math.random() * 900000);

    try {
        const result = await db.query(
            `INSERT INTO blood_requests
             (request_code, patient_name, contact_number, blood_group, component, units_required, hospital_name, city, required_date, priority)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
             RETURNING id, request_code AS "requestCode", patient_name AS "patientName", contact_number AS "contactNumber",
                       blood_group AS "bloodGroup", component, units_required AS "unitsRequired",
                       hospital_name AS "hospitalName", city, required_date AS "requiredDate", priority, status, created_at AS "createdAt"`,
            [requestCode, patientName, contactNumber, bloodGroup, component, Number(unitsRequired), hospitalName, city, requiredDate, priority]
        );

        const newRequest = result.rows[0];
        if (req.io) req.io.emit("emergency_request", newRequest);

        res.status(201).json({
            success: true,
            message: "Emergency blood request submitted successfully!",
            request: newRequest
        });
    } catch (error) {
        console.error("Error creating blood request:", error);
        res.status(500).json({ success: false, message: "Database error while creating blood request." });
    }
};

const getBloodRequests = async (req, res) => {
    try {
        const { city, bloodGroup, status } = req.query;
        let query = `SELECT id, request_code AS "requestCode", patient_name AS "patientName", contact_number AS "contactNumber",
                            blood_group AS "bloodGroup", component, units_required AS "unitsRequired",
                            hospital_name AS "hospitalName", city, required_date AS "requiredDate", priority, status, created_at AS "createdAt"
                     FROM blood_requests WHERE 1=1`;
        const params = [];

        if (city) {
            params.push(`%${city}%`);
            query += ` AND city ILIKE $${params.length}`;
        }
        if (bloodGroup) {
            params.push(bloodGroup);
            query += ` AND blood_group = $${params.length}`;
        }
        if (status) {
            params.push(status);
            query += ` AND status = $${params.length}`;
        }

        query += ` ORDER BY created_at DESC`;
        const result = await db.query(query, params);

        res.status(200).json({ success: true, requests: result.rows });
    } catch (error) {
        console.error("Error fetching blood requests:", error);
        res.status(500).json({ success: false, message: "Database error while fetching blood requests." });
    }
};

const updateRequestStatus = async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;

    if (!["Pending", "Approved", "Fulfilled", "Rejected"].includes(status)) {
        return res.status(400).json({ success: false, message: "Invalid status value." });
    }

    try {
        const result = await db.query(
            `UPDATE blood_requests
             SET status = $1
             WHERE id = $2
             RETURNING id, request_code AS "requestCode", patient_name AS "patientName", blood_group AS "bloodGroup",
                       units_required AS "unitsRequired", hospital_name AS "hospitalName", city, priority, status`,
            [status, id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, message: "Blood request not found." });
        }

        const updatedRequest = result.rows[0];
        if (req.io) req.io.emit("request_status_updated", updatedRequest);

        res.status(200).json({
            success: true,
            message: `Request marked as ${status}.`,
            request: updatedRequest
        });
    } catch (error) {
        console.error("Error updating request status:", error);
        res.status(500).json({ success: false, message: "Database error while updating request status." });
    }
};

module.exports = { createBloodRequest, getBloodRequests, updateRequestStatus };
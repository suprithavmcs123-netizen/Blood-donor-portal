const db = require("../config/db");

const registerDonor = async (req, res) => {
    const { name, age, bloodGroup, city, phone } = req.body;

    if (!name || !age || !bloodGroup || !city || !phone) {
        return res.status(400).json({ success: false, message: "Please fill all required fields." });
    }

    if (Number(age) < 18) {
        return res.status(400).json({ success: false, message: "Donors must be at least 18 years old." });
    }

    try {
        const result = await db.query(
            `INSERT INTO donors (name, age, blood_group, city, phone)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING id, name, age, blood_group AS "bloodGroup", city, is_available`,
            [name, Number(age), bloodGroup, city, phone]
        );

        const newDonor = result.rows[0];
        if (req.io) req.io.emit("donor_registered", newDonor);

        res.status(201).json({
            success: true,
            message: "Donor registered successfully!",
            donor: newDonor
        });
    } catch (error) {
        console.error("Error registering donor:", error);
        res.status(500).json({ success: false, message: "Database error while registering donor." });
    }
};

const getDonors = async (req, res) => {
    try {
        const { city, bloodGroup } = req.query;
        let query = `SELECT id, name, age, blood_group AS "bloodGroup", city, is_available FROM donors WHERE is_available = TRUE`;
        const params = [];

        if (city) {
            params.push(`%${city}%`);
            query += ` AND city ILIKE $${params.length}`;
        }
        if (bloodGroup) {
            params.push(bloodGroup);
            query += ` AND blood_group = $${params.length}`;
        }

        query += ` ORDER BY created_at DESC`;
        const result = await db.query(query, params);

        res.status(200).json({ success: true, donors: result.rows });
    } catch (error) {
        console.error("Error fetching donors:", error);
        res.status(500).json({ success: false, message: "Database error while fetching donors." });
    }
};

module.exports = { registerDonor, getDonors };
const db = require("../config/db");

const addBloodStock = async (req, res) => {
    const { hospitalName, city, bloodGroup, component = "Whole Blood", units } = req.body;

    if (!hospitalName || !city || !bloodGroup || units === undefined) {
        return res.status(400).json({ success: false, message: "Please provide all required details." });
    }

    if (!Number.isInteger(Number(units)) || Number(units) < 0) {
        return res.status(400).json({ success: false, message: "Units must be a non-negative whole number." });
    }

    try {
        const existing = await db.query(
            `SELECT id FROM blood_stock
             WHERE LOWER(hospital_name) = LOWER($1)
               AND LOWER(city) = LOWER($2)
               AND blood_group = $3
               AND component = $4`,
            [hospitalName, city, bloodGroup, component]
        );

        let result;
        if (existing.rows.length > 0) {
            result = await db.query(
                `UPDATE blood_stock
                 SET units = $1, updated_at = CURRENT_TIMESTAMP
                 WHERE id = $2
                 RETURNING id, hospital_name AS "hospitalName", city, blood_group AS "bloodGroup", component, units, updated_at AS "updatedAt"`,
                [Number(units), existing.rows[0].id]
            );
        } else {
            result = await db.query(
                `INSERT INTO blood_stock (hospital_name, city, blood_group, component, units)
                 VALUES ($1, $2, $3, $4, $5)
                 RETURNING id, hospital_name AS "hospitalName", city, blood_group AS "bloodGroup", component, units, updated_at AS "updatedAt"`,
                [hospitalName, city, bloodGroup, component, Number(units)]
            );
        }

        const stock = result.rows[0];
        if (req.io) req.io.emit("stock_updated", stock);

        res.status(201).json({
            success: true,
            message: "Blood stock updated successfully!",
            stock
        });
    } catch (error) {
        console.error("Error updating blood stock:", error);
        res.status(500).json({ success: false, message: "Database error while updating blood stock." });
    }
};

const getBloodStock = async (req, res) => {
    try {
        const { city, bloodGroup, component } = req.query;
        let query = `SELECT id, hospital_name AS "hospitalName", city, blood_group AS "bloodGroup", component, units, updated_at AS "updatedAt" FROM blood_stock WHERE 1=1`;
        const params = [];

        if (city) {
            params.push(`%${city}%`);
            query += ` AND city ILIKE $${params.length}`;
        }
        if (bloodGroup) {
            params.push(bloodGroup);
            query += ` AND blood_group = $${params.length}`;
        }
        if (component) {
            params.push(component);
            query += ` AND component = $${params.length}`;
        }

        query += ` ORDER BY updated_at DESC`;
        const result = await db.query(query, params);

        res.status(200).json({ success: true, bloodStock: result.rows });
    } catch (error) {
        console.error("Error fetching blood stock:", error);
        res.status(500).json({ success: false, message: "Database error while fetching blood stock." });
    }
};

module.exports = { addBloodStock, getBloodStock };
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const db = require("../config/db");

const registerUser = async (req, res) => {
    const { fullName, email, password, role, phone, city, age, bloodGroup, hospitalName, licenseNumber } = req.body;

    if (!fullName || !email || !password || !role || !phone || !city) {
        return res.status(400).json({ success: false, message: "Please fill all required fields." });
    }

    try {
        const existingUser = await db.query("SELECT id FROM users WHERE email = $1", [email.toLowerCase()]);
        if (existingUser.rows.length > 0) {
            return res.status(400).json({ success: false, message: "Email is already registered." });
        }

        const salt = await bcrypt.genSalt(10);
        const passwordHash = await bcrypt.hash(password, salt);

        const userResult = await db.query(
            `INSERT INTO users (full_name, email, password_hash, role, phone, city)
             VALUES ($1, $2, $3, $4, $5, $6)
             RETURNING id, full_name AS "fullName", email, role, phone, city`,
            [fullName, email.toLowerCase(), passwordHash, role, phone, city]
        );
        const newUser = userResult.rows[0];

        // Create role-specific profile if Donor or Hospital
        if (role === "donor") {
            if (!age || !bloodGroup) {
                return res.status(400).json({ success: false, message: "Age and Blood Group are required for donors." });
            }
            await db.query(
                `INSERT INTO donors (user_id, name, age, blood_group, city, phone)
                 VALUES ($1, $2, $3, $4, $5, $6)`,
                [newUser.id, fullName, Number(age), bloodGroup, city, phone]
            );
        } else if (role === "hospital") {
            if (!hospitalName || !licenseNumber) {
                return res.status(400).json({ success: false, message: "Hospital Name and License Number are required." });
            }
            await db.query(
                `INSERT INTO hospitals (user_id, hospital_name, license_number, city)
                 VALUES ($1, $2, $3, $4)`,
                [newUser.id, hospitalName, licenseNumber, city]
            );
        }

        const token = jwt.sign(
            { id: newUser.id, role: newUser.role, email: newUser.email },
            process.env.JWT_SECRET,
            { expiresIn: "7d" }
        );

        res.status(201).json({
            success: true,
            message: "Registration successful!",
            token,
            user: newUser
        });
    } catch (error) {
        console.error("Registration error:", error);
        res.status(500).json({ success: false, message: "Server error during registration." });
    }
};

const loginUser = async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({ success: false, message: "Please provide email and password." });
    }

    try {
        const result = await db.query("SELECT * FROM users WHERE email = $1", [email.toLowerCase()]);
        if (result.rows.length === 0) {
            return res.status(401).json({ success: false, message: "Invalid email or password." });
        }

        const user = result.rows[0];
        const isMatch = await bcrypt.compare(password, user.password_hash);
        if (!isMatch) {
            return res.status(401).json({ success: false, message: "Invalid email or password." });
        }

        const token = jwt.sign(
            { id: user.id, role: user.role, email: user.email },
            process.env.JWT_SECRET,
            { expiresIn: "7d" }
        );

        res.status(200).json({
            success: true,
            message: "Login successful!",
            token,
            user: {
                id: user.id,
                fullName: user.full_name,
                email: user.email,
                role: user.role,
                phone: user.phone,
                city: user.city
            }
        });
    } catch (error) {
        console.error("Login error:", error);
        res.status(500).json({ success: false, message: "Server error during login." });
    }
};

module.exports = { registerUser, loginUser };
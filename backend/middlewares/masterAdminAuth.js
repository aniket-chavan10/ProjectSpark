const jwt = require("jsonwebtoken");

const verifyMasterAdminToken = (req, res, next) => {
  const token = req.header("Authorization")?.replace("Bearer ", ""); // Extract token from Authorization header

  if (!token) {
    return res.status(401).json({ error: "No token provided" });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET); // Verify the token

    // Reject scoped tokens (e.g. overlay operator links) and non-master-admin roles.
    if (decoded.scope || decoded.role !== "master-admin") {
      return res.status(403).json({ error: "Master admin access required" });
    }

    // Attach decoded master admin info to request object
    req.masterAdmin = decoded;

    next(); // Proceed to the next middleware or route handler
  } catch (error) {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
};

module.exports = verifyMasterAdminToken;

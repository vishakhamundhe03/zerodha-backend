const jwt = require("jsonwebtoken");

const verifyUser = (req, res, next) => {
  const token = req.cookies.token;
  if (!token) {
    return res.json({ status: false, message: "No token found" });
  }

  jwt.verify(token, process.env.JWT_SECRET_KEY, async (err, data) => {
    if (err) return res.json({ status: false, message: "Token invalid" });
    req.user = data;
    next();
  });
};

module.exports = verifyUser;

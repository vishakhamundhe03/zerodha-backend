export const signupUser = async (req, res) => {
  try {
    const { email, username, password } = req.body;
    console.log(email, username, password);

    // Your logic here

    res.status(201).json({ message: "Signup successful" });
  } catch (err) {
    res.status(500).json({ message: "Signup failed" });
  }
};

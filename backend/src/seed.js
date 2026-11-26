// Creates (or repairs) the admin account and one response team for EVERY incident category.
// Run it inside the backend folder:  npm run seed
require("dotenv").config();
const connectDB = require("./config/db");
const User = require("./models/User");

const TEAM_PASSWORD = "Team@12345";

const accounts = [
  {
    name: "City Admin",
    email: process.env.SEED_AUTHORITY_EMAIL || "admin@citypulse.test",
    password: process.env.SEED_AUTHORITY_PASSWORD || "Admin@12345",
    role: "authority",
  },
  { name: "Accident and Ambulance Team", email: "accident@citypulse.test", role: "team", specialties: ["accident"] },
  { name: "Water Works Team", email: "water@citypulse.test", role: "team", specialties: ["water_leak"] },
  { name: "Electricity Team", email: "power@citypulse.test", role: "team", specialties: ["power_outage"] },
  { name: "Sanitation Team", email: "garbage@citypulse.test", role: "team", specialties: ["garbage"] },
  { name: "Road Repair Team", email: "roads@citypulse.test", role: "team", specialties: ["damaged_road"] },
  { name: "Traffic Police Team", email: "traffic@citypulse.test", role: "team", specialties: ["traffic"] },
  { name: "General Response Team", email: "general@citypulse.test", role: "team", specialties: ["other"] },
];

async function seed() {
  await connectDB();

  for (const account of accounts) {
    const email = account.email.toLowerCase();
    const password = account.password || TEAM_PASSWORD;
    const existingUser = await User.findOne({ email });

    if (existingUser) {
      // Account already exists: fix its details so the login always works.
      existingUser.name = account.name;
      existingUser.role = account.role;
      existingUser.password = password; // hashed automatically on save
      existingUser.specialties = account.specialties || [];
      existingUser.isAvailable = true;
      await existingUser.save();
      console.log(`Updated  ${account.role.padEnd(9)} ${email}`);
    } else {
      await User.create({ ...account, email, password });
      console.log(`Created  ${account.role.padEnd(9)} ${email}`);
    }
  }

  console.log("\nLogin details:");
  accounts.forEach((a) => {
    const type = a.role === "authority" ? "Admin        " : "Response team";
    console.log(`  ${type} ${a.email}  /  ${a.password || TEAM_PASSWORD}   ${a.specialties ? "(" + a.specialties[0] + ")" : ""}`);
  });
  process.exit(0);
}

seed().catch((error) => {
  console.error("Seed failed:", error.message);
  console.error("Check MONGO_URI in backend/.env and that you are inside the backend folder.");
  process.exit(1);
});
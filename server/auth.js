import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { User } from "./models.js";
import { fail } from "./errors.js";

const credentials = z.strictObject({
  email: z.string().trim().toLowerCase().max(254).email(),
  password: z
    .string()
    .min(8)
    .refine((value) => Buffer.byteLength(value) <= 72, "Use up to 72 bytes."),
});
const registration = credentials.extend({
  name: z.string().trim().min(2).max(60),
});
const cookie = {
  httpOnly: true,
  sameSite: "strict",
  secure: process.env.NODE_ENV === "production",
  path: "/api",
};
const publicUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
});

export function authRouter(secret, demo) {
  const router = Router();
  function signIn(res, user) {
    const token = jwt.sign({ sub: String(user._id) }, secret, {
      expiresIn: "8h",
      algorithm: "HS256",
    });
    res
      .cookie("ops_session", token, { ...cookie, maxAge: 8 * 3600000 })
      .json(publicUser(user));
  }
  router.use(
    ["/login", "/register", "/demo"],
    rateLimit({
      windowMs: 600000,
      limit: 30,
      message: { error: "Too many attempts. Try again later." },
    }),
  );
  router.post("/register", async (req, res) => {
    const { name, email, password } = registration.parse(req.body);
    const user = await User.create({
      name,
      email,
      passwordHash: await bcrypt.hash(password, 12),
    });
    signIn(res.status(201), user);
  });
  router.post("/login", async (req, res) => {
    const { email, password } = credentials.parse(req.body);
    const user = await User.findOne({ email }).select("+passwordHash");
    if (!user || !(await bcrypt.compare(password, user.passwordHash)))
      fail(401, "Incorrect email or password.");
    signIn(res, user);
  });
  if (demo)
    router.post("/demo", async (req, res) => {
      const user = await User.findOne({ email: "alex@example.test" });
      if (!user) fail(404, "Demo user unavailable.");
      signIn(res, user);
    });
  router.post("/logout", (req, res) =>
    res.clearCookie("ops_session", cookie).sendStatus(204),
  );
  router.use(async (req, res, next) => {
    let id;
    try {
      id = jwt.verify(req.cookies.ops_session, secret, {
        algorithms: ["HS256"],
      }).sub;
    } catch {
      fail(401, "Sign in to continue.");
    }
    req.user = await User.findById(id);
    if (!req.user) fail(401, "Please sign in again.");
    next();
  });
  router.get("/me", (req, res) => res.json(publicUser(req.user)));
  router.get("/team", async (req, res) =>
    res.json(await User.find().select("name").sort("name")),
  );
  return router;
}
